import { describe, expect, it } from "vitest";
import { clean, withRead } from "./store";

describe("이 기기 기록", () => {
  it("비었거나 깨졌으면 새로 시작해요", () => {
    const empty = { read: {}, saved: {}, hide: [], folded: [], order: [], known: [], sort: "many", size: 16, city: "서울", range: "3m" };
    expect(clean(null)).toEqual(empty);
    expect(clean("{깨짐")).toEqual(empty);
    expect(clean('{"read":[1],"saved":{"a":{}},"hide":"x","folded":[1,""],"size":"큼"}')).toEqual(empty);
  });
  it("제대로 된 것은 그대로 읽어요", () => {
    const v = { read: { "2026-12-26": ["a"] }, saved: { a: { date: "2026-12-26", item: { cat: "AI", title: "가", body: "나" }, at: "x" } }, hide: ["코인"], folded: ["경제"], order: ["보안", "AI"], known: ["패치"], sort: "rise", size: 19, city: "부산", range: "1y" };
    expect(clean(JSON.stringify(v))).toEqual(v);
  });
  it("접기 · 분야 순서 · 아는 용어가 없던 때의 기록은 모두 펼친 걸로 읽어요", () => {
    expect(clean('{"read":{"2026-12-26":["a"]},"hide":["코인"],"size":19}')).toEqual({ read: { "2026-12-26": ["a"] }, saved: {}, hide: ["코인"], folded: [], order: [], known: [], sort: "many", size: 19, city: "서울", range: "3m" });
  });
  it("이름을 바꾼 용어도 아는 용어로 이어줘요", () => {
    expect(clean('{"known":["주입 취약점","패치","인젝션"]}').known).toEqual(["인젝션", "패치"]);
  });
  it("읽음은 겹치지 않게 더하고 최근 90일만 남겨요", () => {
    let m = withRead(withRead(clean(null), "2026-01-01", ["a"]), "2026-01-01", ["a", "b"]);
    expect(m.read["2026-01-01"]).toEqual(["a", "b"]);
    for (let k = 0; k < 90; k++) m = withRead(m, new Date(Date.UTC(2026, 1, 1 + k)).toISOString().slice(0, 10), ["x"]);
    expect(Object.keys(m.read)).toHaveLength(90);
    expect(m.read["2026-01-01"]).toBeUndefined();
  });
});
