import { describe, expect, it } from "vitest";
import { amountOf, cityOf, dateOf, dayName, deg, fresh, iconOf, mdOf, nameOf, noteOf, nowAt, probOf, read, skyOf, urlOf, versusOf, windOf } from "./weather";

const pad = (n: number) => String(n).padStart(2, "0");
/** 어제부터 일주일 뒤까지. at: 12/27의 지금, wet: 오늘 0시부터 센 시각 → [날씨 번호, 강수확률, 강수량 mm, 눈 cm] */
const raw = (at: string, wet: Record<number, [number, number | null, number?, number?]> = {}, code = 0) => {
  const hs = [...Array(192).keys()].map((k) => k - 24), ds = [...Array(8).keys()].map((k) => k - 1), date = (k: number) => new Date(Date.UTC(2026, 11, 27 + k)).toISOString().slice(0, 10);
  return {
    current: { time: `2026-12-27T${at}`, temperature_2m: -3.4, apparent_temperature: -7.2, weather_code: code, is_day: 1, wind_speed_10m: 3.2 },
    hourly: {
      time: hs.map((k) => `${date(Math.floor(k / 24))}T${pad((k + 24) % 24)}:00`), temperature_2m: hs.map((k) => k / 10) as (number | null)[],
      weather_code: hs.map((k) => wet[k]?.[0] ?? 0), is_day: hs.map((k) => ((k + 24) % 24 > 7 && (k + 24) % 24 < 18 ? 1 : 0)), precipitation_probability: hs.map((k) => (wet[k] ? wet[k][1] : 0)),
      apparent_temperature: hs.map((k) => k / 10 - 4), precipitation: hs.map((k) => wet[k]?.[2] ?? 0), snowfall: hs.map((k) => wet[k]?.[3] ?? 0), wind_gusts_10m: hs.map(() => 5)
    },
    daily: { time: ds.map(date), weather_code: ds.map(() => 3), temperature_2m_max: ds.map((k) => 2.4 + k) as (number | null)[], temperature_2m_min: ds.map((k) => -6.1 + k), precipitation_probability_max: ds.map((k) => k * 10), apparent_temperature_max: ds.map(() => -1), apparent_temperature_min: ds.map(() => -11), precipitation_sum: ds.map(() => 10), snowfall_sum: ds.map(() => 7) }
  };
};
const w = (...a: Parameters<typeof raw>) => read(raw(...a))!;

describe("날씨", () => {
  it("값이 비었거나 모양이 다르면 버려요", () => {
    expect(read(null)).toBeNull();
    expect(read({ error: true, reason: "x" })).toBeNull();
    const now = raw("09:00"); (now.current as { temperature_2m: unknown }).temperature_2m = null;
    expect(read(now)).toBeNull();
    const hole = raw("09:00"); hole.hourly.temperature_2m[54] = null;
    expect(read(hole)).toBeNull();
    const late = raw("09:00"); late.hourly.time.shift();
    expect(read(late)).toBeNull();
  });
  it("오늘 0시부터 내일 24시까지, 그리고 일주일", () => {
    const x = w("09:15");
    expect(x.hours).toHaveLength(49);
    expect([x.hours[0].time, x.hours[48].time]).toEqual(["2026-12-27T00:00", "2026-12-29T00:00"]);
    expect(x.days).toHaveLength(7);
    expect(x.days[0]).toMatchObject({ min: -6.1, max: 2.4, prob: 0 });
    expect(nowAt(w("23:30"))).toBe(23.5);
    expect(x.days.map((d, k) => dayName(k, d.date))).toEqual(["오늘", "내일", "화", "수", "목", "금", "토"]);
    expect([dateOf(0, "2026-12-27"), dateOf(1, "2027-01-01"), mdOf("2027-01-02T00:00")]).toEqual(["오늘 12월 27일 (일)", "내일 1월 1일 (금)", "1/2"]);
  });
  it("뒤쪽 날이 비었으면 그 앞까지만", () => {
    const r = raw("09:00"); r.daily.temperature_2m_max[6] = null;
    expect(read(r)!.days).toHaveLength(5);
  });
  it("지금 기온이 오늘의 최저 · 최고를 벗어나지 않아요", () => {
    const r = raw("09:00"); r.current.temperature_2m = -9;
    expect(read(r)!.days[0]).toMatchObject({ min: -9, max: 2.4 });
  });
  it("확률이 높은데 해나 달이 뜨지 않게", () => {
    expect([iconOf({ code: 0, prob: 54 }), iconOf({ code: 1, prob: 50 }, false), iconOf({ code: 0, prob: 49 }), iconOf({ code: 73, prob: 90 }), iconOf({ code: 0, prob: null }, false)]).toEqual(["cloud", "cloud", "sun", "snow", "moon"]);
    expect([probOf({ code: 0, prob: 19 }), probOf({ code: 3, prob: 20 }), probOf({ code: 61, prob: 5 }), probOf({ code: 61, prob: 0 }), probOf({ code: 61, prob: null })]).toEqual(["", "20%", "5%", "", ""]);
  });
  it("비나 눈 소식 한 줄", () => {
    expect(noteOf(w("09:15"))).toBe("");
    expect(noteOf(w("09:15", { 8: [73, 90], 21: [73, 60] }))).toBe("밤 9시쯤 눈이 올 수 있어요.");
    expect(noteOf(w("09:15", { 12: [61, 80] }))).toBe("낮 12시쯤 비가 올 수 있어요.");
    expect(noteOf(w("09:15", { 24: [61, 80] }))).toBe("밤 12시쯤 비가 올 수 있어요.");
    expect(noteOf(w("23:45", { 25: [71, 71] }))).toBe("내일 새벽 1시쯤 눈이 올 수 있어요.");
    expect(noteOf(w("09:15", { 34: [61, 80] }))).toBe(""); // 24시간 뒤
    expect(noteOf(w("09:15", { 12: [61, 10] }))).toBe("");
    expect(noteOf(w("09:15", {}, 71))).toBe("지금 눈 예보가 있어요.");
  });
  it("비 · 눈의 양", () => {
    expect([amountOf({ rain: 0.04, snow: 0 }), amountOf({ rain: 0.43, snow: null }), amountOf({ rain: 12.4, snow: 0 }), amountOf({ rain: 2, snow: 3 }), amountOf({ rain: null, snow: null })]).toEqual(["", "0.4mm", "12mm", "3cm", ""]);
    expect(w("09:15").days[0]).toMatchObject({ rain: 0, snow: 7, cold: -11, warm: -1 }); // 물 10mm = 눈 7cm라 비는 0
    expect(noteOf(w("09:15", { 21: [73, 60, 2, 1.4], 22: [63, 60, 3, 0] }))).toBe("밤 9시쯤 눈이 올 수 있어요. 24시간 동안 눈 1.4cm, 비 3mm 예상이에요.");
  });
  it("바람이 센 날만 한 줄", () => {
    const r = raw("09:15"); r.hourly.wind_gusts_10m[24 + 15] = 17.4; r.hourly.wind_gusts_10m[24 + 8] = 30;
    expect(windOf(read(r)!)).toBe("오후 3시쯤 바람이 순간 초속 17m까지 강해질 수 있어요.");
    expect(windOf(w("09:15"))).toBe("");
  });
  it("어제 이맘때와 견주기", () => {
    const x = w("09:30"); // 어제 9시 -1.5도, 10시 -1.4도
    expect(x.before).toBeCloseTo(-1.45);
    expect(versusOf(x)).toBe("어제 이맘때보다 2도 낮아요");
    expect([versusOf({ ...x, before: -3.2 }), versusOf({ ...x, before: -8 }), versusOf({ ...x, before: null })]).toEqual(["어제 이맘때와 비슷해요", "어제 이맘때보다 5도 높아요", ""]);
  });
  it("새로 받는 값이 없어도 날씨는 나와요", () => {
    const r = raw("09:00") as { hourly: Record<string, unknown>; daily: Record<string, unknown> };
    for (const k of ["apparent_temperature", "precipitation", "snowfall", "wind_gusts_10m"]) delete r.hourly[k];
    delete r.daily.snowfall_sum;
    expect(read(r)!.hours[0]).toMatchObject({ temp: 0, feels: null, rain: null, snow: null, gust: null });
  });
  it("두 시간이 지났거나 날이 바뀐 날씨는 안 써요", () => {
    const at = Date.parse("2026-12-27T23:30:00+09:00"), x = w("23:30");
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
