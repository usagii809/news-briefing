import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHANGELOG } from "./changelog";
import { APP_VERSION, isNewer } from "./version";

describe("새 버전인지", () => {
  const mine = { version: "v0.9.38", builtAt: 1000 };
  it("번호가 다르고 더 늦게 만든 것만 새 버전이에요", () => {
    expect(isNewer({ version: "v0.9.39", builtAt: 2000 }, mine)).toBe(true);
    expect(isNewer({ version: "v0.9.38", builtAt: 2000 }, mine)).toBe(false); // 같은 번호
    expect(isNewer({ version: "v0.9.37", builtAt: 500 }, mine)).toBe(false); // 더 옛날 것 (CDN 캐시)
    expect(isNewer(null, mine)).toBe(false);
  });
});

describe("업데이트 내역 (changelog.ts)", () => {
  it("번호 · 날짜 모양이 같고, 최신이 맨 위이고, package.json보다 앞서지 않아요", () => {
    for (const r of CHANGELOG) {
      expect(r.version).toMatch(/^v\d+\.\d+\.\d+$/);
      expect(r.date).toMatch(/^\d{1,2}\/\d{1,2}$/);
    }
    const num = (v: string) => v.replace("v", "").split(".").reduce((n, x) => n * 1000 + Number(x), 0);
    const all = CHANGELOG.map((r) => num(r.version));
    expect(all).toEqual([...all].sort((a, b) => b - a));
    expect(num(APP_VERSION)).toBeGreaterThanOrEqual(all[0]);
  });
});

describe("로딩 화면과 업데이트", () => {
  const TO = "v9.9.9", OLD = APP_VERSION;
  let shown: string[], reload: ReturnType<typeof vi.fn>, saved: Map<string, string>, step: () => void, sw: { state: string; postMessage: ReturnType<typeof vi.fn>; addEventListener: unknown };
  /** 서버의 버전 · 확인에 걸리는 시간 · 새로고침하면 열릴 버전 */
  let server: string | null, delay: number, next: string, online: boolean, typing: boolean, update: () => Promise<void>;
  let v: typeof import("./version");
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const to = (s: string) => { sw.state = s; if (s === "activated") next = TO; step(); };

  beforeEach(async () => {
    vi.useFakeTimers();
    shown = []; reload = vi.fn(); saved = new Map(); step = () => {};
    server = TO; delay = 0; next = OLD; online = true; typing = false; update = () => Promise.resolve();
    sw = { state: "installing", postMessage: vi.fn(), addEventListener: (_: string, f: () => void) => { step = f; } };
    vi.stubGlobal("navigator", { get onLine() { return online; }, serviceWorker: { getRegistration: () => Promise.resolve({ update: () => update(), installing: sw, waiting: null }) } });
    vi.stubGlobal("location", { reload });
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, x: string) => void saved.set(k, x) });
    vi.stubGlobal("document", { get activeElement() { return typing ? { tagName: "INPUT" } : null; }, querySelector: () => null, getElementById: () => ({}) });
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("index.html")) return { text: async () => `<meta name="app-version" content="${next}" />` };
      await later(delay);
      if (!server) throw new Error("offline");
      return { ok: true, json: async () => ({ version: server, builtAt: Date.now() * 2 }) };
    });
    vi.resetModules();
    vi.doMock("./splash", () => ({ splash: (s: string) => shown.push(s) }));
    v = await import("./version");
  });
  afterEach(() => { vi.doUnmock("./splash"); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("새 버전이 없으면 확인과 뉴스가 둘 다 끝날 때 닫아요", async () => {
    server = OLD; delay = 1000;
    void v.boot(later(2000));
    await wait(1999); expect(shown).toEqual([]);
    await wait(1); expect(shown).toEqual(["off"]);
  });
  it("뉴스가 먼저 와도 확인이 끝날 때까지 기다려요", async () => {
    server = OLD; delay = 2000;
    void v.boot(later(100));
    await wait(1999); expect(shown).toEqual([]);
    await wait(1); expect(shown).toEqual(["off"]);
  });
  it("새 버전이면 부제목을 바꾸고, 다 받은 뒤에만 새로고침해요. 로딩 화면은 안 닫아요", async () => {
    void v.boot(later(100));
    await wait(500);
    expect(shown).toEqual(["update"]);
    to("installed");
    expect(sw.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    await wait(0); expect(reload).not.toHaveBeenCalled();
    to("activated"); await wait(0);
    expect(reload).toHaveBeenCalledOnce();
    expect(saved.get("news-briefing:justUpdated")).toBe(TO);
    expect(shown).toEqual(["update"]);
  });
  it("확인이 3초를 넘으면 앱을 열고, 늦게 온 새 버전은 점으로만 알려요", async () => {
    delay = 5000;
    void v.boot(later(100));
    await wait(2999); expect(shown).toEqual([]);
    await wait(1); expect(shown).toEqual(["off"]);
    expect(v.newerVersion()).toBe(null);
    await wait(2000);
    expect(v.newerVersion()).toBe(TO);
    expect(shown).toEqual(["off"]);
    expect(reload).not.toHaveBeenCalled();
  });
  it("오프라인이면 확인을 기다리지 않아요", async () => {
    online = false; delay = 60_000;
    void v.boot(Promise.resolve());
    await wait(0); expect(shown).toEqual(["off"]);
  });
  it("못 받으면 새로고침 없이 닫고 점만 남겨요", async () => {
    for (const fail of [() => Promise.reject(new Error("offline")), async () => { sw.state = "redundant"; }]) {
      update = fail; shown = [];
      await v.updateToLatest(TO, () => true);
      expect(shown).toEqual(["update", "off"]);
    }
    void v.boot(Promise.resolve()); await wait(0); // 해본 버전이라 다시 안 해요
    expect(shown).toEqual(["update", "off", "off"]);
    expect(v.newerVersion()).toBe(TO);
    expect(reload).not.toHaveBeenCalled();
  });
  it("받았는데도 새로고침하면 같은 버전이 열리면 새로고침하지 않아요", async () => {
    sw.state = "activated"; // next는 그대로 옛 버전
    await v.updateToLatest(TO, () => true);
    expect(reload).not.toHaveBeenCalled();
    expect(shown).toEqual(["update", "off"]);
  });
  it("10초가 넘으면 닫고, 그 뒤에 다 받아도 새로고침하지 않아요", async () => {
    void v.boot(later(100));
    await wait(v.UPDATE_TIMEOUT - 1); expect(shown).toEqual(["update"]);
    await wait(1); expect(shown).toEqual(["update", "load", "off"]);
    to("activated"); await wait(0);
    expect(reload).not.toHaveBeenCalled();
  });
  it("글자를 쓰는 중이면 시작도 안 하고, 다 받은 순간에 쓰는 중이어도 새로고침하지 않아요", async () => {
    const free = () => !v.writing();
    typing = true;
    await v.updateToLatest(TO, free);
    expect(shown).toEqual([]);
    typing = false;
    const done = v.updateToLatest(TO, free);
    await wait(0);
    typing = true; to("activated"); await wait(0); await done;
    expect(reload).not.toHaveBeenCalled();
    expect(shown).toEqual(["update", "off"]);
  });
});
