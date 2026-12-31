import { describe, expect, it } from "vitest";
import { airOf, hourOf, PLACES, split, statusOf, warnOf } from "../../scripts/weather.mjs";
import { clockOf, readOutside } from "./air";
import { CITIES } from "./weather";

// 2026-12-28 0시에 기상청이 준 글
const REAL = "o 강풍주의보 : 전남광주통합시(흑산도.홍도), 울릉도.독도\r\no 풍랑주의보 : 동해중부안쪽먼바다, 제주도전해상\r\no 대설주의보 : 강원도(철원, 화천, 춘천, 고성산지), 전북자치도(순창)\r\no 건조주의보 : 강원도(동해평지, 강릉평지), 경상북도(영덕, 포항, 울진평지)";
const row = (sidoName: string, stationName: string, pm10Value: string | null, pm25Value: string | null, dataTime: string | null = "2026-12-27 24:00") => ({ sidoName, stationName, pm10Value, pm25Value, pm10Grade1h: "2", pm25Grade1h: null, dataTime });

describe("기상특보", () => {
  it("설정의 도시와 같은 목록이에요", () => { expect(Object.keys(PLACES).sort()).toEqual(CITIES.map((c) => c[0]).sort()); });
  it("실제 글에서 도시를 찾아요 (바다와 다른 시군은 빼고)", () => {
    expect(warnOf(REAL)).toEqual({ 춘천: [{ name: "대설주의보", note: "" }], 강릉: [{ name: "건조주의보", note: "평지" }], 포항: [{ name: "건조주의보", note: "" }] });
    expect(warnOf("o 없음")).toEqual({});
  });
  it("시도 전체 · 일부 · 제외", () => {
    const x = warnOf("o 한파주의보 : 서울(서울동북권, 서울서남권), 대구(군위 제외), 경기도(안산, 수원 제외), 충청북도, 경상북도(영덕, 경주 제외), 강원도(강릉산지 제외), 세종 o 한파경보 : 서울, 제주도(제주도산지 제외), 전남광주통합시(신안(흑산면 제외), 광주)") as Record<string, { name: string; note: string }[]>;
    expect(x.서울).toEqual([{ name: "한파경보", note: "" }, { name: "한파주의보", note: "서울동북권, 서울서남권" }]);
    expect(x.대구[0].note).toBe("군위 제외");
    expect(x.수원).toBeUndefined();
    expect([x.청주, x.포항, x.세종, x.제주, x.광주].map((l) => l[0].note)).toEqual(["", "", "", "", ""]);
    expect(x.강릉[0].note).toBe("산지 제외");
    expect(x.부산).toBeUndefined();
    expect(split("신안(흑산면 제외, 가), 진도")).toEqual(["신안(흑산면 제외, 가)", "진도"]);
  });
  it("가장 최근 것을 쓰고, 모양이 다르면 특보가 없다고 하지 않아요", () => {
    expect(statusOf([{ tmFc: 202612272200, tmSeq: 327, tmEf: "202612272200", t6: "o 없음" }, { tmFc: 202612280000, tmSeq: 328, tmEf: "202612280000", t6: REAL }])).toMatchObject({ time: "2026-12-28T00:00", city: { 춘천: [{ name: "대설주의보" }] } });
    expect(() => statusOf([])).toThrow();
    expect(() => statusOf([{ tmFc: 1, tmSeq: 1, tmEf: "202612280000", t6: "" }])).toThrow();
    expect(() => warnOf("점검 중입니다")).toThrow();
  });
});

describe("대기질", () => {
  it("24시는 다음 날 0시", () => {
    expect([hourOf("2026-12-31 24:00"), hourOf("2026-12-28 09:00"), hourOf(null), hourOf("-")]).toEqual(["2027-01-01T00:00", "2026-12-28T09:00", null, null]);
  });
  it("앞 측정소가 비었거나 오래됐으면 다음 측정소, 시도가 다르면 안 써요", () => {
    const x = airOf([row("서울", "중구", "35", "-"), row("서울", "종로구", "35", "25"), row("부산", "연산동", "2", "4", "2026-12-27 10:00"), row("부산", "전포동", "19", "15"), row("경기", "신정동", "9", "9"), row("전남광주", "농성동", "26", null)]) as Record<string, { at: string }>;
    expect(x.서울).toEqual({ at: "종로구", time: "2026-12-28T00:00", pm10: { v: 35, g: 2 }, pm25: { v: 25, g: 2 } });
    expect(x.부산.at).toBe("전포동");
    expect(x.울산).toBeUndefined();
    expect(x.광주).toMatchObject({ pm10: { v: 26 }, pm25: null });
  });
});

describe("도로 옆 측정소", () => {
  it("서울의 다른 측정소가 다 멈췄을 때만 써요 (2027-01-01 아침)", () => {
    const old = "2026-12-31 24:00", now = "2027-01-01 08:00";
    const road = row("서울", "청계천로", "53", "7", now), rest = [row("서울", "중구", "28", "10", old), row("인천", "구월동", "70", "12", now)];
    const x = airOf([road, ...rest]) as Record<string, object>;
    expect(x.서울).toMatchObject({ at: "청계천로", road: true, time: "2027-01-01T08:00", pm10: { v: 53 } });
    expect(x.인천).not.toHaveProperty("road");
    expect((airOf([road, ...rest, row("서울", "용산구", "30", null, now)]) as Record<string, object>).서울).toMatchObject({ at: "용산구" });
  });
});

describe("앱에서 읽기", () => {
  const now = Date.parse("2026-12-28T01:00:00+09:00");
  const raw = { air: { at: "x", city: { 춘천: { at: "중앙로", time: "2026-12-28T00:00", pm10: { v: 14, g: 1 }, pm25: { v: 14, g: 1 } } } }, warn: { at: "2026-12-27T15:50:00Z", time: "2026-12-28T00:00", city: { 춘천: [{ name: "대설주의보", note: "" }] } } };
  it("특보 없음과 모름을 구별해요", () => {
    expect(readOutside(raw, "춘천", now)).toMatchObject({ air: { at: "중앙로" }, warns: [{ name: "대설주의보" }] });
    expect(readOutside(raw, "서울", now)).toEqual({ air: null, noAir: false, warns: [], warnTime: "2026-12-28T00:00" });
    expect(readOutside(null, "서울", now)).toEqual({ air: null, noAir: false, warns: null, warnTime: "" });
    expect(readOutside(raw, "춘천", now + 5 * 3600_000)).toEqual({ air: null, noAir: false, warns: null, warnTime: "" });
  });
  it("받았는데 그 도시 값만 빈 것과 못 받은 것을 구별해요", () => {
    const got = { ...raw, air: { ...raw.air, at: "2026-12-27T15:30:00Z" } };
    expect(readOutside(got, "서울", now)).toMatchObject({ air: null, noAir: true });
    expect(readOutside(got, "춘천", now)).toMatchObject({ air: { at: "중앙로" }, noAir: false });
    expect(readOutside(got, "서울", now + 4 * 3600_000)).toMatchObject({ air: null, noAir: false });
  });
  it("시각 적기", () => { expect([clockOf("2026-12-28T00:00"), clockOf("2026-12-28T16:30", false)]).toEqual(["12월 28일 0시", "16시 30분"]); });
});
