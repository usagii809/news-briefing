import { describe, expect, it } from "vitest";
import { cityOf, deg, fresh, linesOf, nameOf, noteOf, read, skyOf, urlOf } from "./weather";

/** 이틀 치 48시간. at: 지금, wet: 시각(0~47) → [날씨 번호, 강수확률] */
const raw = (at: string, wet: Record<number, [number, number | null]> = {}, code = 0) => {
  const k48 = [...Array(48).keys()];
  return {
    current: { time: at, temperature_2m: -3.4, apparent_temperature: -7.2, weather_code: code, is_day: 1 },
    hourly: {
      time: k48.map((k) => `2026-12-${k < 24 ? 27 : 28}T${String(k % 24).padStart(2, "0")}:00`),
      temperature_2m: k48.map((k) => k / 10), weather_code: k48.map((k) => wet[k]?.[0] ?? 0), is_day: k48.map((k) => (k % 24 > 7 && k % 24 < 18 ? 1 : 0)),
      precipitation_probability: k48.map((k) => (wet[k] ? wet[k][1] : 0))
    },
    daily: { time: ["2026-12-27", "2026-12-28"], temperature_2m_max: [2.4, 5], temperature_2m_min: [-6.1, -1] }
  };
};
const w = (...a: Parameters<typeof raw>) => read(raw(...a))!;

describe("날씨", () => {
  it("값이 비었거나 모양이 다르면 버려요", () => {
    expect(read(null)).toBeNull();
    expect(read({ error: true, reason: "x" })).toBeNull();
    const r = raw("2026-12-27T09:00"); (r.current as { temperature_2m: unknown }).temperature_2m = null;
    expect(read(r)).toBeNull();
    expect(w("2026-12-27T09:15")).toMatchObject({ temp: -3.4, feels: -7.2, min: -6.1, max: 2.4, day: true });
  });
  it("아침에는 3시간마다 24시까지", () => {
    expect(linesOf(w("2026-12-27T09:15")).map((l) => l.name)).toEqual(["지금", "12시", "15시", "18시", "21시", "24시"]);
    expect(linesOf(w("2026-12-27T00:00"))).toHaveLength(9);
  });
  it("밤에는 내일 것까지 여섯 줄", () => {
    expect(linesOf(w("2026-12-27T23:45")).map((l) => l.name)).toEqual(["지금", "24시", "내일 3시", "내일 6시", "내일 9시", "내일 12시"]);
  });
  it("3시간 사이의 비와 눈도 그 줄에 보여줘요", () => {
    const l = linesOf(w("2026-12-27T09:15", { 20: [73, 60], 23: [0, 20], 15: [0, 10] }));
    expect(l.map((x) => x.wet)).toEqual(["", "", "", "", "눈 60%", "비 20%"]);
    expect(l[4]).toMatchObject({ sky: "snow", what: "눈" });
    expect(linesOf(w("2026-12-27T09:15", { 12: [61, null] }))[1].wet).toBe("비");
  });
  it("비나 눈 소식 한 줄", () => {
    expect(noteOf(w("2026-12-27T09:15"))).toBe("");
    expect(noteOf(w("2026-12-27T09:15", { 21: [73, 60] }))).toBe("밤 9시쯤 눈이 올 수 있어요.");
    expect(noteOf(w("2026-12-27T09:15", { 12: [61, 80] }))).toBe("낮 12시쯤 비가 올 수 있어요.");
    expect(noteOf(w("2026-12-27T09:15", { 24: [61, 80] }))).toBe("밤 12시쯤 비가 올 수 있어요.");
    expect(noteOf(w("2026-12-27T23:45", { 30: [61, 80] }))).toBe("내일 오전 6시쯤 비가 올 수 있어요.");
    expect(noteOf(w("2026-12-27T09:15", { 30: [61, 80] }))).toBe(""); // 화면에 안 보이는 시간
    expect(noteOf(w("2026-12-27T09:15", { 12: [61, 10] }))).toBe("");
    expect(noteOf(w("2026-12-27T10:15", { 25: [61, 80] }))).toBe("");
    expect(noteOf(w("2026-12-27T09:15", {}, 71))).toBe("지금 눈 예보가 있어요.");
  });
  it("두 시간이 지났거나 날이 바뀐 날씨는 안 써요", () => {
    const at = Date.parse("2026-12-27T23:30:00+09:00"), x = w("2026-12-27T23:30");
    expect(fresh(x, at, at + 60_000)).toBe(true);
    expect(fresh(x, at, at + 40 * 60_000)).toBe(false);
    const m = Date.parse("2026-12-27T09:00:00+09:00");
    expect(fresh(x, m, m + 119 * 60_000)).toBe(true);
    expect(fresh(x, m, m + 121 * 60_000)).toBe(false);
  });
  it("날씨 번호 · 기온 · 도시", () => {
    expect([0, 2, 3, 45, 53, 66, 63, 75, 81, 86, 95].map(nameOf)).toEqual(["맑음", "구름 조금", "흐림", "안개", "이슬비", "어는 비", "비", "눈", "소나기", "눈", "천둥번개"]);
    expect([skyOf(0, true), skyOf(1, false), skyOf(3, true), skyOf(80, true), skyOf(85, false), skyOf(99, true)]).toEqual(["sun", "moon", "cloud", "rain", "snow", "storm"]);
    expect([deg(-0.4), deg(-3.4), deg(2.5)]).toEqual(["0°", "-3°", "3°"]);
    expect([cityOf("부산"), cityOf("없는 곳"), cityOf(null)]).toEqual(["부산", "서울", "서울"]);
    expect(urlOf("부산")).toContain("latitude=35.18&longitude=129.08");
  });
});
