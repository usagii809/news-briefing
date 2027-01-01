import { describe, expect, it } from "vitest";
import { badFigs } from "../../scripts/figs.mjs";
import { readMap } from "../../scripts/maps.mjs";
import { between, barScale, digits, gap, marksOf, nameWidth, show, slopeAt, spanRange, spanTicks, spread, ticks, yearOf } from "./fig";

describe("그림 계산", () => {
  it("소수 자리를 맞추고 부호를 붙여요", () => {
    expect(digits([-0.1, -0.11])).toBe(2);
    expect(show(-0.1, "%", 2)).toBe("-0.10%");
    expect(show(0.12, "%", 2, true)).toBe("+0.12%");
    expect(show(0, "%", 2, true)).toBe("0.00%");
    expect(show(5246.43, "", 2)).toBe("5,246.43");
  });
  it("막대 길이는 값에 비례하고, 0에서 시작해요", () => {
    const s = barScale([{ name: "가", value: -75 }, { name: "나", value: 25 }]);
    expect(s.zero).toBe(75);
    expect(s.box(-75)).toEqual({ from: 0, size: 75 });
    expect(s.box(25)).toEqual({ from: 75, size: 25 });
    expect(barScale([{ name: "가", value: 96 }, { name: "나", value: 48 }]).box(48)).toEqual({ from: 0, size: 50 });
  });
  it("눈금은 값을 모두 감싸고 3~5개예요", () => {
    for (const list of [[1432.1, 1478.9], [0.5, 3.75], [5246, 4010], [-0.3, 0.2], [7, 7]]) {
      const t = ticks(list);
      expect(t[0]).toBeLessThanOrEqual(Math.min(...list));
      expect(t[t.length - 1]).toBeGreaterThanOrEqual(Math.max(...list));
      expect(t.length).toBeGreaterThanOrEqual(2);
      expect(t.length).toBeLessThanOrEqual(5);
    }
  });
  it("기울기 그래프: 작은 차이를 부풀리지 않고, 글자는 안 겹쳐요", () => {
    const at = slopeAt([46, 37, 31, 40]);
    expect([at(46), at(31)]).toEqual([0, 1]);
    const near = slopeAt([50, 49]);
    expect(near(49) - near(50)).toBeLessThan(0.1);
    expect(spread([90, 60], 42)).toEqual([96, 54]);
    expect(spread([0, 150], 42)).toEqual([0, 150]);
    const four = spread([10, 12, 11, 100], 42).sort((a, b) => a - b);
    four.slice(1).forEach((v, k) => expect(v - four[k]).toBeGreaterThanOrEqual(42 - 0.02));
  });
  it("비교표 첫 칸은 이름 길이에 맞추되 너무 넓어지지 않아요", () => {
    expect(nameWidth(["SK하이닉스", "삼성전자"], 2)).toBeGreaterThan(5.2);
    expect(nameWidth(["규모"], 2)).toBeLessThan(4.6);
    expect(nameWidth(["아주아주아주아주긴이름"], 3)).toBeLessThan(6.5);
  });
  it("전후 차이: %끼리는 %포인트, 크게 달라졌으면 적지 않아요", () => {
    expect(gap(38, 28.1, "억 원")).toEqual({ diff: -9.9, unit: "억 원" });
    expect(gap(3.25, 3.5, "%")).toEqual({ diff: 0.25, unit: "%포인트" });
    expect(gap(5, 5, "%")?.diff).toBe(0);
    expect(gap(0, 0)?.diff).toBe(0);
    for (const [a, b] of [[12, 62], [47.9, 25.8], [0, 3], [-5, 5]]) expect(gap(a, b)).toBeNull();
  });
  it("차이는 자리가 있을 때만 화살표 위에", () => {
    expect(between("3.25%", "3.5%", "+0.25%포인트")).toBe(true);
    expect(between("25,288억 원", "17,237억 원", "-8,051억 원")).toBe(false);
  });
});

describe("목록 아이콘", () => {
  it("도표와 그림을 나눠요", () => {
    const of = (...types: string[]) => marksOf(types.map((type) => ({ type })) as never);
    expect(marksOf(undefined)).toEqual({ chart: false, picture: false });
    expect(of("bars", "table")).toEqual({ chart: true, picture: false });
    expect(of("route")).toEqual({ chart: false, picture: true });
    expect(of("line", "timeline")).toEqual({ chart: true, picture: true });
  });
});

describe("그림 검사", () => {
  const item = (fig: object) => ({ cat: "경제", title: "가", body: "하나\n\n둘", figs: [{ title: "제목", source: "자료", after: 1, ...fig }] });
  const rows = [{ name: "가", value: 60 }, { name: "나", value: 40 }];
  it("열 가지 모두 받아요", () => {
    const good = [
      { type: "bars", rows, base: { name: "평균", value: 50 } }, { type: "cols", rows, unit: "%", sign: true }, { type: "share", unit: "%", rows },
      { type: "line", x: ["1월", "2월", "3월"], lines: [{ name: "가", values: [1, 2, 3] }] }, { type: "change", from: rows[0], to: rows[1] },
      { type: "slope", x: ["올해", "내년"], unit: "%", guess: true, lines: [{ name: "가", values: [46, 37] }, { name: "나", values: [31, 40] }] },
      { type: "timeline", rows: [{ when: "1일", what: "가", state: "지남" }, { when: "2일", what: "나", state: "예정" }] },
      { type: "flow", steps: [{ title: "가", now: true }], cases: [{ when: "가", steps: [{ title: "나" }] }, { when: "나", steps: [{ title: "다" }] }] },
      { type: "route", stops: [{ name: "가", state: "운행" }, { name: "나", state: "계획" }] }, { type: "table", cols: ["가", "나"], rows: [{ name: "입장", cells: ["찬성", "반대"] }] }
    ];
    for (const f of good) expect(badFigs(item(f))).toEqual([]);
  });
  it("틀린 그림을 짚어줘요", () => {
    const bad = [
      { type: "pie", rows }, { type: "bars", rows, after: 3 }, { type: "bars", rows, source: "" }, { type: "bars", rows, desc: "가".repeat(151) }, { type: "bars", rows: [{ name: "가", value: "60" }, rows[1]] }, { type: "bars", rows, 메모: "x" },
      { type: "share", unit: "%", rows: [rows[0], { name: "나", value: 20 }] }, { type: "line", x: ["1월", "2월", "3월"], lines: [{ name: "가", values: [1, 2] }] },
      { type: "slope", x: ["올해", "내년"], lines: [{ name: "가", values: [46, 41] }, { name: "나", values: [31, 40] }] }, { type: "slope", x: ["올해", "내년"], lines: [{ name: "가", values: [46] }, { name: "나", values: [31, 40] }] },
      { type: "timeline", rows: [{ when: "1일", what: "가", state: "예정" }, { when: "2일", what: "나", state: "지남" }] }, { type: "table", cols: ["가", "나"], rows: [{ name: "입장", cells: ["찬성"] }] }
    ];
    for (const f of bad) expect(badFigs(item(f)).length, JSON.stringify(f)).toBeGreaterThan(0);
    expect(badFigs({ cat: "용어", title: "가", body: "나", figs: [] })).toHaveLength(1);
    for (const f of [null, { type: "bars" }, { type: "flow" }, { type: "route" }, { type: "table" }, { type: "line" }, { type: "slope" }]) expect(() => badFigs({ cat: "AI", body: "가", figs: [f] })).not.toThrow();
  });
});

describe("기간 그림", () => {
  it("해 · 달 · 날을 한 줄 위의 숫자로. 끝은 그 기간의 마지막까지", () => {
    expect(yearOf("2027")).toBe(2027);
    expect(yearOf("2027", true)).toBe(2028);
    expect(yearOf("2027-07")).toBe(2027.5);
    expect(yearOf("2026-12-31", true)).toBeCloseTo(2027, 9);
    expect(yearOf("2027-02-28", true)).toBeCloseTo(yearOf("2027-03-01"), 9);
  });
  it("눈금은 2~6개이고 틀 안에 있어요", () => {
    for (const [a, b] of [["2026-12-23", "2027-01-08"], ["2026-12-30", "2027-01-02"], ["2026-11-01", "2027-01-20"], ["2026-09", "2027-04"], ["2024-03", "2031"], ["1998", "2040"]]) {
      const lo = yearOf(a), hi = yearOf(b, true), t = spanTicks(lo, hi);
      expect(t.length, a).toBeGreaterThanOrEqual(2);
      expect(t.length, a).toBeLessThanOrEqual(6);
      for (const v of t) { expect(v.at).toBeGreaterThanOrEqual(lo - 1e-6); expect(v.at).toBeLessThanOrEqual(hi + 1e-6); }
    }
  });
  it("같은 해와 달은 되풀이하지 않아요", () => {
    expect(spanRange("2026-12-23", "2026-12-25")).toBe("2026년 12월 23일 ~ 25일");
    expect(spanRange("2026-12-31", "2027-01-01")).toBe("2026년 12월 31일 ~ 2027년 1월 1일");
    expect(spanRange("2027-01", "2027-06")).toBe("2027년 1월 ~ 6월");
    expect(spanRange("2027", "2031")).toBe("2027년 ~ 2031년");
    expect(spanRange("2027-03")).toBe("2027년 3월");
  });
});

describe("지도 · 관계도 · 몇 중 몇 · 기간 검사", () => {
  const bad = (fig: object) => badFigs({ cat: "국제", title: "가", body: "하나", figs: [{ title: "제목", source: "자료", after: 1, ...fig }] }, readMap);
  const map = { type: "map", map: "중동", asof: "2027-01-01" };
  it("맞는 그림은 통과해요", () => {
    for (const f of [
      { ...map, spots: [{ name: "테헤란", kind: "장소" }, { name: "나비치트", kind: "공격", what: "공습", at: [33.87, 36.11], in: "레바논" }, { name: "홍해 항로", kind: "사고", at: [20.5, 38.3], in: "바다" }], moves: [{ from: "예멘", to: "테헤란", what: "가" }], zoom: ["테헤란", "나비치트"] },
      { type: "map", map: "수도권", asof: "2027-01-01", keys: [{ name: "가", areas: ["서울 전체", "성남시"] }, { name: "나", areas: ["구리시"], partly: true }] },
      { type: "map", map: "서울", asof: "2027-01-01", unit: "%", sign: true, rows: [{ name: "강남구", value: 0.1 }, { name: "중구", value: -0.1 }] },
      { type: "links", hub: { name: "가", icon: "회사" }, from: [{ name: "나", what: "출자" }], to: [{ name: "다", what: "공급", icon: "서버" }] },
      { type: "dots", of: 8, unit: "개", rows: [{ name: "가", on: 1 }] },
      { type: "spans", asof: "2027-01-01", rows: [{ name: "가", parts: [{ from: "2026", to: "2027-06", what: "공사", state: "지금" }, { from: "2030", what: "개통", state: "예정" }] }] },
      { type: "flow", steps: [{ title: "가", icon: "메일" }, { title: "나" }] }
    ]) expect(bad(f), JSON.stringify(f)).toEqual([]);
  });
  it("없는 이름, 틀린 자리, 겹친 색, 어긋난 때는 막아요", () => {
    for (const f of [
      { ...map, map: "화성", spots: [{ name: "테헤란", kind: "장소" }] }, map, { ...map, asof: undefined, spots: [{ name: "테헤란", kind: "장소" }] },
      { ...map, spots: [{ name: "테헤렌", kind: "장소" }] }, { ...map, spots: [{ name: "가", kind: "공격", at: [33.87, 36.11] }] },
      { ...map, spots: [{ name: "가", kind: "공격", at: [36.11, 33.87], in: "레바논" }] }, { ...map, spots: [{ name: "가", kind: "공격", at: [24, 45], in: "바다" }] }, { ...map, spots: [{ name: "가", kind: "폭격", at: [24, 45], in: "사우디아라비아" }] },
      { type: "map", map: "수도권", asof: "2027-01-01", keys: [{ name: "가", areas: ["서울 전체"] }, { name: "나", areas: ["강남구"] }] },
      { ...map, keys: [{ name: "가", areas: ["constructor"] }] }, { ...map, spots: [{ name: "테헤란", kind: "장소" }], moves: [{ from: "없는 곳", to: "테헤란", what: "가" }] },
      { type: "links", hub: { name: "가" }, to: [{ name: "나", what: "다" }] }, { type: "links", hub: { name: "가", icon: "없는 그림" }, to: [{ name: "나", what: "다" }, { name: "라", what: "마" }] },
      { type: "dots", of: 8, unit: "개", rows: [{ name: "가", on: 9 }] }, { type: "dots", of: 100, unit: "명", rows: [{ name: "가", on: 9 }] },
      { type: "spans", asof: "2027-01-01", rows: [{ name: "가", parts: [{ from: "2028", what: "개통", state: "지남" }, { from: "2030", what: "가", state: "예정" }] }] },
      { type: "spans", asof: "2027-01-01", rows: [{ name: "가", parts: [{ from: "2031", to: "2030", what: "개통", state: "예정" }, { from: "2030", what: "가", state: "예정" }] }] },
      { type: "flow", steps: [{ title: "가", icon: "x" }, { title: "나" }] }
    ]) expect(bad(f).length, JSON.stringify(f)).toBeGreaterThan(0);
    for (const t of ["map", "links", "dots", "spans"]) expect(() => bad({ type: t, spots: [null], keys: [null], rows: [null], to: [null], hub: null, moves: [null], map: "중동" })).not.toThrow();
  });
  it("겹친 것, 안 보이는 화살표, 기준일과 어긋난 상태를 막아요", () => {
    const span = (from: string, to: string | undefined, state: string) => ({ type: "spans", asof: "2027-01-01", rows: [{ name: "가", parts: [{ from, to, what: "나", state }, { from: "2030", what: "다", state: "예정" }] }] });
    const go = { from: "이란", to: "이스라엘", what: "가" };
    for (const f of [
      span("2020", "2021", "지금"), span("2029", "2031", "지금"), span("2026", "2028", "지남"), span("2025", "2028", "예정"),
      { ...map, moves: [go, { ...go, what: "나" }] }, { ...map, keys: [{ name: "가", areas: ["이란"] }, { name: "가", areas: ["이라크"] }] }, { ...map, moves: [{ from: "가자", to: "가자지구", what: "가" }] }
    ]) expect(bad(f).length, JSON.stringify(f)).toBeGreaterThan(0);
    for (const f of [span("2026-12-31", "2027-01-01", "지금"), span("2026", "2026-12", "지남"), span("2027", "2031", "예정"), span("2027", "2031", "지금"), { ...map, moves: [go] }]) expect(bad(f), JSON.stringify(f)).toEqual([]);
    const one = { cat: "국제", title: "가", body: "하나", figs: [{ ...map, title: "가", source: "나", after: 1, moves: [go] }] };
    expect(badFigs(one, readMap, "2026-12-31")).toHaveLength(1);
    expect(badFigs(one, readMap, "2027-01-01")).toEqual([]);
  });
  it("작은 섬도 제 지역으로 적을 수 있어요", () => {
    for (const [m, at, where] of [["전국", [37.241, 131.867], "경북"], ["한반도", [37.241, 131.867], "한국"], ["세계", [1.35, 103.82], "싱가포르"]]) expect(bad({ type: "map", map: m, asof: "2027-01-01", spots: [{ name: "가", kind: "사고", at, in: where }] }), String(m)).toEqual([]);
  });
  it("틀린 이름에는 비슷한 이름을 알려줘요", () => expect(bad({ type: "map", map: "수도권", asof: "2027-01-01", keys: [{ name: "가", areas: ["분당구"] }] }).join()).toContain("성남시 분당구"));
});
