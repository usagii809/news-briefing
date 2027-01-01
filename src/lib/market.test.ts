import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blsOf, bokOf, cells, checkBok, checkEvents, ecbOf, ecosOf, eiaOf, eventsFor, fedOf, krxOf, merge, pack, thin, tidy, unpack, ustOf, yoy } from "../../scripts/market.mjs";
import { EMBEDS, GROUPS, SERIES } from "../../scripts/market-list.mjs";
import { agenda, cut, diffOf, embedUrl, groupsOf, isLate, isPast, nearest, nextOf, placeOf, rangeFor, rangeOf, read, stampOf, startOf, stepOf, type Point, type Series } from "./market";

const file = (name: string) => JSON.parse(readFileSync(new URL(`../../scripts/${name}`, import.meta.url), "utf8"));
const S = (id: string) => (SERIES as Series[]).find((s) => s.id === id)!;
const P = (...x: [string, number][]): Point[] => x.map(([date, v]) => ({ date, v }));

describe("지표 받기: 출처마다 읽는 법", () => {
  it("ECB: 유로 기준 세 값으로 원/달러와 원/100엔을 계산해요. 하나라도 비면 그날은 빼요", () => {
    const row = (c: string, d: string, v: string) => `EXR.D.${c},D,${c},EUR,SP00,A,${d},${v},"US dollar/Euro, ECB"`;
    const x = ecbOf(["KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE,TITLE", row("USD", "2026-12-30", "1.25"), row("KRW", "2026-12-30", "1700"), row("JPY", "2026-12-30", "200"), row("USD", "2026-12-31", ""), row("KRW", "2026-12-31", "1700")].join("\n"));
    expect(x).toEqual({ usdkrw: [["2026-12-30", 1360]], jpykrw: [["2026-12-30", 850]] });
    expect(cells('a,"b, ""c""",,d')).toEqual(["a", 'b, "c"', "", "d"]);
  });
  it("미국 재무부: 칸 이름으로 찾고 날짜 모양을 바꿔요", () => {
    expect(ustOf('Date,"1 Mo","2 Yr","10 Yr"\n12/31/2026,4.10,4.98,5.21\n12/30/2026,4.10,,5.06')).toEqual({ us2y: [["2026-12-31", 4.98]], us10y: [["2026-12-30", 5.06], ["2026-12-31", 5.21]] });
  });
  it("EIA: 한 줄이 한 주. 쉬는 날은 빼고, 해를 넘기는 주도 맞아요", () => {
    const tr = (w: string, v: string[]) => `<tr><td class='B6'>&nbsp;&nbsp;${w}</td>${v.map((x) => `<td class='B3'>${x}</td>`).join("")}</tr>`;
    const html = `<table><tr><td>Week Of</td></tr>${tr("2026 Dec-21 to Dec-25", ["70.1", "70.2", "70.3", "70.4", ""])}${tr("2026 Dec-28 to Jan- 1", ["71", "", "72.5", "73", "&nbsp;"])}</table>`;
    expect(eiaOf(html)).toEqual([["2026-12-21", 70.1], ["2026-12-22", 70.2], ["2026-12-23", 70.3], ["2026-12-24", 70.4], ["2026-12-28", 71], ["2026-12-30", 72.5], ["2026-12-31", 73]]);
    expect(() => eiaOf(tr("2026 Dec-22 to Dec-26", ["1", "2", "3", "4", "5"]))).toThrow();
  });
  it("BLS · 물가 상승률: 빠진 달과 그다음 해 같은 달은 비워요", () => {
    const x = blsOf({ status: "REQUEST_SUCCEEDED", Results: { series: [{ seriesID: "A", data: [{ year: "2026", period: "M10", value: "330" }, { year: "2026", period: "M11", value: "103.7" }, { year: "2025", period: "M10", value: "-" }, { year: "2025", period: "M11", value: "100" }, { year: "2025", period: "M13", value: "9" }] }] } });
    expect(yoy(x.A)).toEqual([["2026-11-01", 3.7]]);
    expect(() => blsOf({ status: "REQUEST_NOT_PROCESSED" })).toThrow();
  });
  it("연준 · 거래소 · 한국은행", () => {
    expect(fedOf({ refRates: [{ effectiveDate: "2026-12-30", percentRate: 4.08, targetRateFrom: 4, targetRateTo: 4.25 }] })).toEqual([["2026-12-30", 4.25]]);
    const item = [{ basDt: "20261230", idxNm: "코스피", clpr: "5177.8" }, { basDt: "20261230", idxNm: "코스피 200", clpr: "700" }];
    expect(krxOf({ response: { body: { items: { item } } } }, (x: { idxNm: string }) => x.idxNm === "코스피")).toEqual([["2026-12-30", 5177.8]]);
    expect(krxOf({ response: { body: { items: "" } } }, () => true)).toEqual([]);
    expect(ecosOf({ StatisticSearch: { row: [{ TIME: "202611", DATA_VALUE: "120.4" }, { TIME: "20261130", DATA_VALUE: "3.25" }] } })).toEqual([["2026-11-01", 120.4], ["2026-11-30", 3.25]]);
    expect(() => ecosOf({ RESULT: { CODE: "INFO-200" } })).toThrow("INFO-200");
  });
});

describe("지표 받기: 모으기", () => {
  it("지난 값 위에 새 값을 얹고, 이상한 값은 버려요", () => {
    expect(merge([["2026-12-29", 1], ["2026-12-30", 2]], [["2026-12-30", 3], ["2026-12-31", NaN], ["", 4]])).toEqual([["2026-12-29", 1], ["2026-12-30", 3]]);
  });
  it("최근은 하루하루, 옛날은 한 주에 하나, 마지막 값은 그대로", () => {
    const rows = tidy(Array.from({ length: 1000 }, (_, k) => [new Date(Date.UTC(2024, 3, 6) + k * 864e5).toISOString().slice(0, 10), k]));
    const out = thin(rows, "day", "2024-05-01");
    expect(out[out.length - 1]).toEqual(rows[999]);
    expect(out[0][0] >= "2024-05-01").toBe(true);
    expect(out.some(([d]: [string, number]) => d === "2024-05-12")).toBe(true); // 일요일 = 그 주의 마지막 값
    expect(out.some(([d]: [string, number]) => d === "2024-05-14")).toBe(false);
    expect(out.filter(([d]: [string, number]) => d >= rows[700][0]).length).toBe(300);
    expect(out.length).toBeLessThan(550);
  });
  it("옛날 값도 그달의 최저 · 최고는 남아요 (2020년 4월 20일 유가 -36.98달러)", () => {
    const rows = tidy(Array.from({ length: 2000 }, (_, k) => { const d = new Date(Date.UTC(2020, 0, 1) + k * 864e5).toISOString().slice(0, 10); return [d, d === "2020-04-20" ? -36.98 : d === "2021-03-09" ? 999 : 50 + (k % 5)]; }));
    const once = thin(rows, "day", "2020-01-01"), twice = thin(once, "day", "2020-01-01");
    for (const out of [once, twice]) expect(out.filter(([, v]: [string, number]) => v < 0 || v > 900)).toEqual([["2020-04-20", -36.98], ["2021-03-09", 999]]);
    expect(once.length).toBeLessThan(900);
  });
  it("정책금리는 바뀐 날만, 10년 전에 이미 정해진 금리부터", () => {
    expect(thin([["2015-01-01", 1], ["2016-06-09", 1.25], ["2017-11-30", 1.5], ["2017-12-01", 1.5], ["2018-01-05", 1.5]], "step", "2016-12-18")).toEqual([["2016-12-18", 1.25], ["2017-11-30", 1.5], ["2018-01-05", 1.5]]);
  });
  it("파일에 적었다 읽어도 같아요", () => {
    const rows = [["2026-12-24", 1], ["2026-12-28", 2.5], ["2027-01-01", 3]];
    expect(unpack(pack(rows))).toEqual(rows);
    expect([unpack({ from: "x" }), unpack({ from: "2026-13-45", g: [0], v: [1] })]).toEqual([[], []]);
  });
});

describe("적어 둔 파일", () => {
  it("일정에 잘못된 것이 없어요", () => { expect(checkEvents(file("market-events.json").events)).toEqual([]); });
  it("잘못된 일정을 잡아요", () => {
    expect(checkEvents([{ date: "2027-02-30", time: "25:00", kind: "x", name: "" }]).length).toBe(6);
  });
  it("앞으로 볼 것만 날짜순으로, 확인한 주소는 앱에 안 보내요", () => {
    const e = (date: string, time?: string) => ({ date, time, name: date + time, kind: "rate", sure: true, src: "https://a" });
    const out = eventsFor([e("2027-02-01"), e("2027-01-08", "22:30"), e("2027-01-08", "09:00"), e("2026-12-01"), e("2028-01-01")], "2027-01-01");
    expect(out.map((x: { date: string; time?: string }) => [x.date, x.time])).toEqual([["2027-01-08", "09:00"], ["2027-01-08", "22:30"], ["2027-02-01", undefined]]);
    expect(out[0]).not.toHaveProperty("src");
  });
  it("한국 기준금리 표에 잘못된 것이 없어요 (check-market.mjs와 같은 검사)", () => { expect(checkBok(file("market-bok.json"), new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10))).toEqual([]); });
  it("기준금리 표의 잘못을 잡아요", () => {
    const ok = { checked: "2027-01-01", changes: [["2016-06-09", 1.25], ["2017-11-30", 1.5], ["2026-11-26", 1.75]] };
    expect(checkBok(ok, "2027-01-01")).toEqual([]);
    expect(bokOf(ok).bok).toEqual([...ok.changes, ["2027-01-01", 1.75]]);
    const bad = (changes: unknown[], checked = "2027-01-01") => checkBok({ checked, changes }, "2027-01-01").length;
    // 2018년 4월 20일 2.0%는 한국은행 표에 잘못 적힌 줄이에요 (ECOS의 날짜별 값은 그때 1.5%)
    expect([bad([...ok.changes, ["2018-04-20", 2]]), bad(ok.changes.slice(1)), bad([...ok.changes, ["2026-12-01", 3]]), bad(ok.changes, "2027-01-02"), bad(ok.changes, "2026-01-01")]).toEqual([1, 1, 1, 1, 1]);
  });
  it("목록: 이름이 겹치지 않고 묶음이 모두 있어요", () => {
    const ids = [...SERIES, ...EMBEDS].map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of [...SERIES, ...EMBEDS]) expect(GROUPS).toContain(s.group);
  });
});

describe("앱에서 읽기", () => {
  const raw = { at: "2027-01-01T09:38:46Z", series: { usdkrw: pack([["2026-12-24", 1339.4], ["2026-12-31", 1328.35]]), bok: pack([["2026-08-27", 3], ["2026-11-26", 3.25], ["2027-01-01", 3.25]]), wti: { from: "2026-12-01", g: [0, 0], v: [1, 2] }, brent: { from: "2026-13-45", g: [0], v: [1] }, zzz: {} }, events: [{ date: "2027-01-08", time: "22:30", kind: "stat", name: "미국 고용보고서", sure: true }, { date: "2027-01-08", kind: "earn", name: "삼성전자", sure: false }, { date: "x", kind: "rate", name: "나" }, { date: "2027-01-09", kind: "toString", name: "다" }] };
  const m = read(raw)!;
  it("모양이 이상한 지표와 일정만 빼요", () => {
    expect(Object.keys(m.lines)).toEqual(["usdkrw", "bok"]);
    expect(m.events.map((e) => e.name)).toEqual(["미국 고용보고서", "삼성전자"]);
    expect([read(null), read({ at: "x" }), read({ at: raw.at, series: {} })]).toEqual([null, null, null]);
  });
  it("정책금리는 하루하루로 펴서, 어느 날을 짚어도 그날 금리예요", () => {
    const b = m.lines.bok;
    expect(b.length).toBe(128);
    expect(b.find((p) => p.date === "2026-11-25")!.v).toBe(3);
    expect(b.find((p) => p.date === "2026-11-26")!.v).toBe(3.25);
    expect([stampOf(S("bok"), b), stepOf(S("bok"), b)]).toEqual(["11/26부터", { text: "+0.25%포인트", way: "up" }]);
  });
  it("달라진 폭: 값은 %, 금리는 %포인트", () => {
    expect(stepOf(S("usdkrw"), m.lines.usdkrw)).toEqual({ text: "-0.82%", way: "down" });
    expect([diffOf(S("us10y"), 5.06, 5.21).text, diffOf(S("uscpi"), 3.7, 3.7).text]).toEqual(["+0.15%포인트", "변동 없음"]);
  });
  it("기간: 달력으로 세고, 쉬는 날이면 바로 앞 거래일부터", () => {
    expect([startOf("2026-03-31", "1m"), startOf("2024-02-29", "1y"), startOf("2027-01-01", "1w"), startOf("2026-12-31", "10y")]).toEqual(["2026-02-28", "2023-02-28", "2026-12-25", "2016-12-31"]);
    const list = P(["2026-11-20", 1], ["2026-11-27", 2], ["2026-12-01", 3], ["2026-12-31", 4]);
    expect(cut(list, "1m").list.map((p) => p.v)).toEqual([2, 3, 4]); // 한 달 전(11월 30일)이 쉬는 날이라 27일부터
    expect(cut(P(["2026-11-27", 2], ["2026-11-30", 3], ["2026-12-31", 4]), "1m").list.map((p) => p.v)).toEqual([3, 4]);
    expect([cut(list, "1y").full, cut(list, "1m").full]).toEqual([false, true]);
    expect([rangeOf("x"), rangeOf("5y"), rangeFor(S("uscpi"), "1w"), rangeFor(S("uscpi"), "5y"), rangeFor(S("btc"), "1w")]).toEqual(["3m", "5y", "1y", "5y", "1w"]);
  });
  it("그래프 자리는 개수가 아니라 날짜로", () => {
    const at = placeOf(P(["2026-01-01", 10], ["2026-01-02", 20], ["2026-01-11", 30]), 10, 30);
    expect(at).toEqual([{ x: 0, y: 100 }, { x: 10, y: 50 }, { x: 100, y: 0 }]);
    expect([nearest(at, 4), nearest(at, 40), nearest(at, 90)]).toEqual([0, 1, 2]);
  });
  it("늦은 값", () => { expect([isLate(S("wti"), P(["2026-12-29", 1]), "2027-01-01"), isLate(S("wti"), P(["2026-12-10", 1]), "2027-01-01")]).toEqual([false, true]); });
  it("코스피 값을 직접 받으면 코스피 위젯은 빠져요", () => {
    const ids = (lines: object) => groupsOf(lines as never)[0].embeds.map((e) => e.id);
    expect(ids({})).toContain("ksic");
    expect(ids({ kospi: P(["2026-12-30", 1]) })).not.toContain("ksic");
  });
  it("일정은 한국 날짜로 오늘부터", () => {
    const now = Date.parse("2027-01-07T15:30:00Z"); // 한국은 8일 0시 30분
    expect(agenda(m.events, "", now)).toMatchObject([{ date: "2027-01-08", left: 0, list: [{}, {}] }]);
    expect(agenda(m.events, "earn", now)[0].list.length).toBe(1);
    expect(agenda(m.events, "", now + 864e5)).toEqual([]);
  });
  it("다음 일정: 시각이 지난 것은 빼고, 금리 결정이 먼저예요", () => {
    const e = (date: string, time: string, kind: string, name: string) => ({ date, time, kind, name, sure: true, note: "" });
    const list = [e("2027-01-14", "15:00", "earn", "TSMC"), e("2027-01-14", "", "rate", "금통위"), e("2027-01-28", "04:00", "rate", "FOMC"), e("2027-01-28", "22:30", "stat", "GDP")];
    expect(nextOf(list, Date.parse("2027-01-10T00:00:00Z"))!.list.map((x) => x.name)).toEqual(["금통위", "TSMC"]);
    const night = Date.parse("2027-01-28T23:00:00+09:00"), noon = Date.parse("2027-01-28T12:00:00+09:00");
    expect(nextOf(list, noon)!.list.map((x) => x.name)).toEqual(["GDP"]);
    expect([nextOf(list, night), isPast(list[2], noon), isPast(list[3], noon), isPast(list[1], noon)]).toEqual([undefined, true, false, false]);
  });
  it("앞 달 값이 빠졌으면 견주지 않아요 (2026년 10월 미국 물가)", () => {
    expect(stepOf(S("uscpi"), P(["2026-09-01", 3.7], ["2026-11-01", 3.7]))).toBeNull();
    expect(stepOf(S("uscpi"), P(["2026-10-01", 3.5], ["2026-11-01", 3.7]))).toEqual({ text: "+0.2%포인트", way: "up" });
  });
  it("위젯 주소", () => {
    const o = JSON.parse(decodeURIComponent(embedUrl("INDEX:DXY", "10y", true).split("#")[1]));
    expect(o).toMatchObject({ symbol: "INDEX:DXY", dateRange: "120M", colorTheme: "dark" });
  });
});
