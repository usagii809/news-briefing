import { describe, expect, it } from "vitest";
import { badFigs } from "../../scripts/figs.mjs";
import { between, barScale, digits, gap, marksOf, nameWidth, show, slopeAt, spread, ticks } from "./fig";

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
