// 중간에 끊기거나 저장이 안 될 때: 전부 되거나 전혀 안 되거나, 반쪽은 남지 않아야 해요
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveNews } from "../../scripts/news.mjs";
import type { Briefing, Item } from "./types";

const KEY = "news-briefing:mine", D = "2026-12-28";
const news = { cat: "AI", title: "가", body: "나" } as Item;
let disk: Map<string, string>, full: boolean;
beforeEach(() => {
  disk = new Map(); full = false;
  vi.resetModules();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => { if (full) throw new Error("자리 없음"); disk.set(k, v); }
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("기기 저장", () => {
  const open = () => import("./store");
  it("저장하지 못한 스크랩도 다음 동작 뒤에 남고, 자리가 나면 같이 저장돼요", async () => {
    const s = await open();
    s.setSize(19);
    const before = disk.get(KEY);
    full = true;
    expect(s.toggleSaved(D, news)).toEqual({ on: true, ok: false });
    expect(s.toggleKnown("패치")).toBe(false);
    expect(disk.get(KEY)).toBe(before);
    expect(Object.keys(s.getMine().saved)).toHaveLength(1);
    full = false;
    expect(s.setCity("부산")).toBe(true);
    s.setSize(16); // 저장된 변경을 두 번 얹지 않아요 (known이 도로 빠지지 않게)
    const v = JSON.parse(disk.get(KEY)!);
    expect([Object.keys(v.saved).length, v.known, v.city, v.size]).toEqual([1, ["패치"], "부산", 16]);
  });
  it("저장이 아예 안 되는 화면에서도 켜고 끄기가 한 번씩만 먹어요", async () => {
    full = true;
    const s = await open();
    s.toggleKnown("패치"); s.setSize(19); s.setCity("부산");
    expect(s.getMine().known).toEqual(["패치"]);
    s.toggleKnown("패치"); s.setSize(16);
    expect(s.getMine().known).toEqual([]);
  });
  it("못 저장한 사이 다른 탭이 저장한 것도 같이 남아요", async () => {
    const a = await open(); a.setSize(19);
    vi.resetModules();
    const b = await open();
    full = true; a.toggleKnown("패치");
    full = false; b.hideWord("코인"); a.setCity("부산");
    const v = JSON.parse(disk.get(KEY)!);
    expect([v.known, v.hide, v.city, v.size]).toEqual([["패치"], ["코인"], "부산", 19]);
  });
  it("저장된 기록이 깨지면 화면에 있던 것으로 이어가요", async () => {
    const s = await open();
    s.toggleSaved(D, news);
    disk.set(KEY, "{깨짐");
    s.setSize(19);
    expect(Object.keys(JSON.parse(disk.get(KEY)!).saved)).toHaveLength(1);
  });
});

describe("뉴스 받기", () => {
  const index = (v: string) => ({ days: [{ date: D, v, headline: "" }, { date: "2026-12-27", v: "z", headline: "" }], months: [{ m: "2026-12", v }], terms: "", changed: [] });
  const day = (date: string, headline: string) => ({ date, headline, items: [] }) as unknown as Briefing;
  async function open(answer: (path: string) => unknown) {
    vi.stubGlobal("fetch", async (url: string) => {
      const v = await answer(url.replace("./data/", ""));
      return { ok: v !== undefined, status: v === undefined ? 404 : 200, json: async () => (typeof v === "string" ? JSON.parse(v) : v) };
    });
    return import("./newsData");
  }
  it("목록이 잘리거나 모양이 틀리면 지난 목록을 그대로 써요", async () => {
    let now: unknown = index("1");
    const n = await open(() => now);
    await n.refresh();
    for (now of ['{"days":[', {}, null, { days: [{}], months: [] }]) {
      await n.refresh();
      expect(n.getNews().index).toEqual(index("1"));
      expect(n.getNews().stale).toBe(true);
      expect(JSON.parse(disk.get("news-briefing:index")!)).toEqual(index("1"));
    }
  });
  it("전부 받는 사이에 고쳐진 날은 새 글이 남아요", async () => {
    let v = "1", go = () => {};
    const wait = new Promise<void>((r) => { go = r; });
    const n = await open(async (p) => {
      if (p.startsWith("index")) return index(v);
      if (p.startsWith("d/")) return day(D, p.endsWith("v=2") ? "새 글" : "옛 글");
      if (p.endsWith("v=2")) return [day(D, "새 글"), day("2026-12-27", "")];
      await wait;
      return [day(D, "옛 글"), day("2026-12-27", "")];
    });
    await n.refresh();
    const all = n.loadAll();
    v = "2";
    await n.refresh(); await n.loadDay(D);
    go();
    expect(await all).toBe(false); // 목록이 바뀌었으니 다 받은 걸로 치지 않아요
    expect(n.getNews().days.get(D)!.headline).toBe("새 글");
    expect(await n.loadAll()).toBe(true);
    expect(n.getNews().days.size).toBe(2);
  });
});

describe("파일 쓰기와 올리기", () => {
  const root = mkdtempSync(join(tmpdir(), "news-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  const run = (cwd: string, cmd: string, ...args: string[]) => execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

  it("뉴스 파일을 다 쓰지 못하면 원래 파일이 그대로예요", () => {
    const dir = join(root, "save"), file = join(dir, "a.json"), raw = '{\n  "a": 1\n}\n';
    mkdirSync(dir);
    writeFileSync(file, raw);
    mkdirSync(`${file}.tmp`); // 쓸 수 없게 막아요
    expect(() => saveNews(file, raw, { a: 2 })).toThrow();
    expect(readFileSync(file, "utf8")).toBe(raw);
    rmSync(`${file}.tmp`, { recursive: true, force: true });
    saveNews(file, raw, { a: 2 });
    expect(readFileSync(file, "utf8")).toBe('{\n  "a": 2\n}\n');
    expect(readdirSync(dir)).toEqual(["a.json"]);
  });

  it("날씨는 새 자료도 지난 자료도 없으면 파일을 안 만들어요", () => {
    const old = join(root, "old.json"), to = join(root, "now.json");
    writeFileSync(old, "null");
    const go = () => spawnSync("node", ["scripts/weather.mjs", old, to], { env: { ...process.env, DATA_GO_KR_KEY: "" } }).status;
    expect([go(), existsSync(to)]).toEqual([0, false]);
    writeFileSync(old, '{"air":{"at":"x"}}');
    expect([go(), readFileSync(to, "utf8")]).toEqual([0, '{"air":{"at":"x"}}']);
  });

  it("안 올린 앱 커밋이 있으면 뉴스 올리기를 멈추고, 못 올린 뉴스 커밋은 이어서 올려요", () => {
    const far = join(root, "far.git"), here = join(root, "here");
    mkdirSync(here);
    for (const d of ["news", "scripts", "src/maps"]) cpSync(d, join(here, d), { recursive: true });
    const git = (...a: string[]) => run(here, "git", "-c", "user.name=t", "-c", "user.email=t@t", ...a);
    run(root, "git", "init", "-q", "--bare", "-b", "main", far);
    git("init", "-q", "-b", "main"); git("config", "user.name", "t"); git("config", "user.email", "t@t");
    git("add", "-A"); git("commit", "-qm", "처음"); git("remote", "add", "origin", far); git("push", "-q", "-u", "origin", "main");
    const day = readdirSync(join(here, "news")).sort().at(-1)!.slice(0, -5), file = join(here, "news", `${day}.json`);
    const top = () => run(root, "git", "-C", far, "rev-parse", "main");
    const edit = (t: string) => writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), headline: t }));
    const publish = () => spawnSync("sh", ["scripts/publish-news.sh", day], { cwd: here, encoding: "utf8" });

    writeFileSync(join(here, "app.txt"), "하는 중"); git("add", "app.txt"); git("commit", "-qm", "앱");
    edit("하나");
    const before = top(), stopped = publish();
    expect([stopped.status, top()]).toEqual([1, before]);
    expect(stopped.stdout).toContain("app.txt");

    git("reset", "-q", "--hard", "HEAD~1");
    edit("둘"); git("commit", "-qam", "뉴스"); // 커밋만 하고 끊긴 것
    expect(publish().status).toBe(0);
    expect(JSON.parse(run(root, "git", "-C", far, "show", `main:news/${day}.json`)).headline).toBe("둘");
  }, 30_000);
});
