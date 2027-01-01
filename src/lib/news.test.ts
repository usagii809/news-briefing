import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { RENAMED, termName } from "../../scripts/terms.mjs";
import { badLinks, badPrev, bundle, changedOf, keepWritten, missingAbbr, readNews, relOf, termsOf, validate } from "../../scripts/news.mjs";

const dir = fileURLToPath(new URL("../../news", import.meta.url));
const ok = (date = "2026-12-26") => ({ date, headline: "제목", updatedAt: `${date}T00:00:00Z`, items: [{ cat: "AI", title: "가", body: "나", url: "https://a.kr/1" }, { cat: "용어", title: "다(ABC)", body: "라" }] });

describe("뉴스 파일", () => {
  it("news 폴더의 파일이 모두 괜찮아요", () => { expect(() => readNews(dir)).not.toThrow(); });
  it("바꾼 용어는 새 이름만 용어집에 있어요", () => {
    const names = termsOf(readNews(dir)).map((t: { title: string }) => termName(t.title));
    for (const [old, now] of Object.entries(RENAMED)) { expect(names).toContain(now); expect(names).not.toContain(old); }
  });
  it("잘못된 곳을 짚어줘요", () => {
    expect(validate(ok(), "2026-12-26")).toEqual([]);
    expect(validate(ok(), "2026-12-27")).toHaveLength(1);
    expect(validate({ ...ok(), 메모: "x" }, "2026-12-26")).toHaveLength(1);
    const bad = ok();
    bad.items[0] = { cat: "연예", title: "가", body: "", url: "http://a.kr" };
    expect(validate(bad, "2026-12-26")).toHaveLength(3);
    expect(validate(null)).toHaveLength(1);
    expect(validate({ ...ok("2026-02-30") })).toContain("date가 날짜가 아니에요: 2026-02-30");
  });
  it("용어에 나온 뉴스와 분야를 붙여요 (최신이 먼저, 비트코인 소식은 비트코인도)", () => {
    const day = (date: string, items: object[]) => ({ date, items });
    const all = [
      day("2026-12-27", [{ cat: "경제", title: "나", body: "ETF 자금", tags: ["비트코인"] }]),
      day("2026-12-26", [{ cat: "보안", title: "가", body: "ETF와 RCE" }, { cat: "용어", title: "ETF(Fund)", body: "뜻" }, { cat: "용어", title: "안 나온 말", body: "뜻" }])
    ];
    const [etf, none] = termsOf(all as never);
    expect(etf.seen).toEqual([{ date: "2026-12-27", title: "나" }, { date: "2026-12-26", title: "가" }]);
    expect(etf.fields).toEqual(["경제", "비트코인", "보안"]);
    expect(none.seen).toEqual([]);
    expect(missingAbbr(all[1] as never, all as never)).toEqual(["RCE"]);
    const term = day("2026-12-28", [{ cat: "용어", title: "CVSS(Scoring System)", body: "점수. KEV도 봐요" }]);
    expect(missingAbbr(term as never, [term, ...all] as never)).toEqual(["KEV"]);
  });
  it("모든 기사와 용어에 밑줄 그을 용어가 적혀 있고, 글에 실제로 나와요", () => {
    const all = readNews(dir), list = termsOf(all);
    expect(all.flatMap((b) => badLinks(b, list))).toEqual([]);
    const patriot = list.find((t: { title: string }) => termName(t.title) === "패트리엇");
    expect(patriot.terms).toContain("방공");
    expect(patriot.terms).not.toContain("발의");
  }, 60_000); // 뉴스가 쌓일수록 오래 걸려서 기본 5초로는 모자라요
  it("뜻이 달라 뺀 기사는 그 용어가 나온 뉴스에도 안 나와요", () => {
    const all = [{ date: "2026-12-26", items: [{ cat: "국제", title: "가", body: "한 발의 값", terms: [] }, { cat: "용어", title: "발의", body: "뜻" }] }];
    expect(termsOf(all as never)[0].seen).toEqual([]);
  });
  it("누리꾼 의견은 날짜와 커뮤니티가 있어야 하고, 빈 목록도 돼요", () => {
    const v = { date: "2026-12-25", text: "의견이에요.", where: "클리앙", url: "https://a.kr/1" };
    const bad = (voices: unknown, n = 0) => { const b = ok(); Object.assign(b.items[n], { voices }); return validate(b, "2026-12-26"); };
    expect(bad([v])).toEqual([]);
    expect(bad([])).toEqual([]);
    expect(bad([v], 1)).toHaveLength(1);
    expect(bad([v, v])).toHaveLength(1);
    expect(bad("없음")).toHaveLength(1);
    for (const x of [{ date: undefined }, { date: "2026-11-20" }, { where: "" }, { url: "http://a.kr" }, { text: "가".repeat(201) }, { name: "별명" }]) expect(bad([{ ...v, ...x }])).toHaveLength(1);
    expect(bad([1, 2, 3, 4, 5].map((n) => ({ ...v, text: `${n}` })))).toHaveLength(1);
  });
  it("용어집 분야가 잘못되면 짚어줘요", () => {
    const b = ok(), t = b.items[1] as { fields?: string[] };
    t.fields = ["경제", "비트코인"];
    expect(validate(b, "2026-12-26")).toEqual([]);
    t.fields = ["코인"];
    expect(validate(b, "2026-12-26")).toHaveLength(1);
  });
  it("한자는 용어에만, 한자가 든 글자로", () => {
    const b = ok(), [news, term] = b.items as { hanja?: string }[];
    term.hanja = "웹 防火壁";
    expect(validate(b, "2026-12-26")).toEqual([]);
    term.hanja = "방화벽";
    expect(validate(b, "2026-12-26")).toHaveLength(1);
    delete term.hanja;
    news.hanja = "金利";
    expect(validate(b, "2026-12-26")).toHaveLength(1);
  });
  it("달라진 내용은 본문의 문장을 그대로 가리켜야 해요", () => {
    const u = { at: "11명이 다쳤어요.", date: "2026-12-27", text: "13명이 다쳤어요", source: "자료" };
    const check = (more: object, body = "불이 났어요. 11명이 다쳤어요.\n\n지금은 꺼졌어요.") => {
      const b = ok();
      Object.assign(b.items[0], { body, updates: [{ ...u, ...more }] });
      return validate(b, "2026-12-26");
    };
    expect(check({})).toEqual([]);
    expect(check({ date: "2026-12-26" })).toEqual([]);
    for (const more of [{ at: "12명이 다쳤어요." }, { at: "1명이 다쳤어요." }, { at: "11명이" }, { at: "11명이 다쳤어요.\n\n지금은 꺼졌어요." }, { at: "" }, { date: "2026-12-25" }, { date: "12월 27일" }, { text: "" }, { text: "13명이 다쳤어요." }, { text: "가".repeat(151) }, { source: "" }, { url: "https://a.kr" }]) expect([more, check(more).length]).toEqual([more, 1]);
    expect(check({}, "11명이 다쳤어요. 11명이 다쳤어요.")).toHaveLength(1);
    const b = ok(), [news, term] = b.items as { updates?: unknown }[];
    news.updates = [];
    expect(validate(b, "2026-12-26")).toHaveLength(1);
    news.updates = [null];
    expect(validate(b, "2026-12-26")).toHaveLength(1);
    delete news.updates;
    term.updates = [u];
    expect(validate(b, "2026-12-26")).toHaveLength(1);
  });
  it("가장 최근에 확인한 하루치 달라진 내용만 모아요", () => {
    const up = (date: string, text: string) => ({ at: "나", date, text, source: "자료" });
    const day = (date: string, items: object[]) => ({ date, items });
    const old = day("2026-12-26", [{ title: "가", updates: [up("2026-12-27", "하나"), up("2026-12-28", "둘"), up("2026-12-28", "셋")] }, { title: "나" }]);
    const now = day("2026-12-28", [{ title: "다", updates: [up("2026-12-28", "넷")] }]);
    const n = (text: string) => ({ text, source: "자료" });
    expect(changedOf([now, old])).toEqual({ on: "2026-12-28", list: [{ date: "2026-12-28", title: "다", notes: [n("넷")] }, { date: "2026-12-26", title: "가", notes: [n("둘"), n("셋")] }] });
    expect(changedOf([day("2026-12-29", []), now])?.on).toBe("2026-12-28");
    expect(changedOf([day("2026-12-30", []), now])).toBeUndefined();
    expect(changedOf([day("2026-12-30", [])])).toBeUndefined();
  });
  it("내용이 바뀐 날만 주소 번호가 바뀌어요", () => {
    const a = ok("2027-01-01"), b = ok("2026-12-31");
    const index = (l: unknown[]) => JSON.parse((bundle(l as never) as Record<string, string>)["index.json"]);
    const one = index([a, b]), two = index([{ ...a, headline: "고침" }, b]);
    expect(one.days.map((d: { date: string }) => d.date)).toEqual(["2027-01-01", "2026-12-31"]);
    expect(one.months.map((x: { m: string }) => x.m)).toEqual(["2027-01", "2026-12"]);
    expect(two.days[0].v).not.toBe(one.days[0].v);
    expect(two.days[1].v).toBe(one.days[1].v);
    expect(two.months[1].v).toBe(one.months[1].v);
  });
});

describe("용어가 나온 기사 수", () => {
  const all = readNews(dir), made = bundle(all) as Record<string, string>;
  const list = JSON.parse(made["terms.json"]) as { title: string; n: number; on: Record<string, number>; seen: unknown[]; since: string; date: string; all?: string }[];
  it("terms에 적힌 기사 수와 같고, 기사 목록의 수와도 같아요", () => {
    for (const t of list) {
      const name = termName(t.title);
      const n = all.flatMap((b: { items: { cat: string; terms?: string[] }[] }) => b.items).filter((i: { cat: string; terms?: string[] }) => i.cat !== "용어" && i.terms?.includes(name)).length;
      expect([name, t.n]).toEqual([name, n]);
      expect(t.all ? JSON.parse(made[t.all.split("?")[0]]).length : t.seen.length).toBe(n);
      expect(t.since <= t.date).toBe(true);
    }
  });
});

describe("이어진 소식", () => {
  const day = (date: string, items: object[]) => ({ date, headline: "제목", updatedAt: `${date}T00:00:00Z`, items });
  const item = (title: string, prev?: object[]) => ({ cat: "보안", title, body: "나", ...(prev && { prev }) });
  const p = (date: string, title: string) => ({ date, title });
  it("prev가 가리키는 기사가 모두 있어요", () => { const all = readNews(dir); expect(all.flatMap((b) => badPrev(b, all))).toEqual([]); });
  it("바로 앞 기사만 적어도 양쪽에 이어지고, 최신 3건까지예요", () => {
    const all = [
      day("2026-12-05", [item("마", [p("2026-12-04", "라")])]), day("2026-12-04", [item("라", [p("2026-12-03", "다")])]),
      day("2026-12-03", [item("다", [p("2026-12-02", "나")])]), day("2026-12-02", [item("나", [p("2026-12-01", "가")]), item("딴 소식")]), day("2026-12-01", [item("가")])
    ];
    const rel = relOf(all as never);
    expect(rel.get("2026-12-01|가")).toEqual([p("2026-12-05", "마"), p("2026-12-04", "라"), p("2026-12-03", "다")]);
    expect(rel.get("2026-12-05|마")).toEqual([p("2026-12-04", "라"), p("2026-12-03", "다"), p("2026-12-02", "나")]);
    expect(rel.has("2026-12-02|딴 소식")).toBe(false);
    const sent = JSON.parse((bundle(all as never) as Record<string, string>)["d/2026-12-05.json"]).items[0];
    expect(sent.prev).toBeUndefined();
    expect(sent.rel).toHaveLength(3);
  });
  it("앞선 날짜가 아니거나 없는 기사면 짚어줘요", () => {
    const b = day("2026-12-05", [item("마", [p("2026-12-05", "바")])]);
    expect(validate(b, "2026-12-05")).toHaveLength(1);
    const c = day("2026-12-05", [item("마", [p("2026-12-04", "없는 기사")])]);
    expect(validate(c, "2026-12-05")).toEqual([]);
    expect(badPrev(c as never, [c] as never)).toHaveLength(1);
  });
});

describe("요약한 시각", () => {
  const at = (h: string) => `2027-01-01T${h}:00:00Z`;
  const news = (title: string, more: object = {}) => ({ cat: "AI", title, body: "나", ...more });
  const day = (h: string, items: object[]) => ({ date: "2027-01-01", headline: "제목", updatedAt: at(h), items });
  it("나중에 고쳐도 먼저 올린 기사에는 처음 시각이 남고, 새 기사는 새 시각", () => {
    const b = day("05", [news("가"), news("새 제목", { url: "https://a.kr/1" }), news("추가"), { cat: "용어", title: "다", body: "라" }]);
    expect(keepWritten(b as never, day("01", [news("가"), news("옛 제목", { url: "https://a.kr/1" }), { cat: "용어", title: "다", body: "라" }]) as never)).toBe(true);
    expect(b.items.map((i) => (i as { written?: string }).written)).toEqual([at("01"), at("01"), undefined, undefined]);
    expect(validate(b, "2027-01-01")).toEqual([]);
    // 한 번 더 고쳐도 처음 시각 그대로, 두 번째에 올린 기사는 두 번째 시각
    const c = day("09", [news("가"), news("추가")]);
    keepWritten(c as never, b as never);
    expect(c.items.map((i) => (i as { written?: string }).written)).toEqual([at("01"), at("05")]);
  });
  it("처음 올리는 날과 시각이 그대로인 날은 아무것도 안 적어요", () => {
    const b = day("01", [news("가")]);
    expect(keepWritten(b as never, undefined as never)).toBe(false);
    expect(keepWritten(b as never, day("01", [news("가")]) as never)).toBe(false);
    expect(b.items[0]).not.toHaveProperty("written");
  });
  it("시각이 아니거나 용어에 적으면 막아요", () => {
    expect(validate(day("01", [news("가", { written: "아침" })]), "2027-01-01")).toHaveLength(1);
    expect(validate(day("01", [news("가"), { cat: "용어", title: "다", body: "라", written: at("01") }]), "2027-01-01")).toHaveLength(1);
  });
});
