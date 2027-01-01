// 경제 지표: GitHub Actions가 받아 둔 파일(market 가지의 now.json)만 읽어요 (scripts/market.mjs). 이름 · 설명 · 출처는 scripts/market-list.mjs
import { useSyncExternalStore } from "react";
import { EMBEDS, EVENT_KINDS, GROUPS, SERIES } from "../../scripts/market-list.mjs";
import { show } from "./fig";
import { keepAsking, mdOf } from "./weather";

export interface Series { id: string; group: string; name: string; unit: string; digits: number; kind: "day" | "step" | "month"; src: { name: string; url: string }; note: string }
export interface Embed { id: string; group: string; name: string; symbol: string; note: string; instead?: string }
export interface Point { date: string; v: number }
/** 지표 이름 → 값들. 오래된 것부터 */
export type Lines = Record<string, Point[]>;
/** sure: 발표하는 곳이 정한 날짜인지, 아니면 예상인지. time: 한국 시각 "HH:MM", 모르면 빈 글자 */
export interface Event { date: string; time: string; kind: string; name: string; sure: boolean; note: string }
export interface Market { at: number; lines: Lines; events: Event[] }

const DAY = 86400_000, DATE = /^\d{4}-\d\d-\d\d$/;
const isDay = (d: unknown): d is string => typeof d === "string" && DATE.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));
const dayNo = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY);
const dateOfNo = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const obj = (x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? x : {}) as Record<string, unknown>;
const nums = (x: unknown) => (Array.isArray(x) && x.every((n) => typeof n === "number" && Number.isFinite(n)) ? (x as number[]) : []);

/** 바뀐 날만 적힌 금리를 하루하루로 펴요 (선이 계단처럼 그려지고, 어느 날을 짚어도 그날의 금리가 나와요) */
function daily(list: Point[]): Point[] {
  return list.flatMap((p, k) => {
    const from = dayNo(p.date), to = k + 1 < list.length ? dayNo(list[k + 1].date) : from + 1;
    return Array.from({ length: to - from }, (_, i) => ({ date: dateOfNo(from + i), v: p.v }));
  });
}
/** 받은 파일 읽기. 모양이 이상한 지표만 빼고 나머지는 보여줘요. 쓸 게 없으면 null */
export function read(raw: unknown): Market | null {
  const r = obj(raw), at = Date.parse(String(r.at)), lines: Lines = {};
  for (const s of SERIES) {
    const one = obj(obj(r.series)[s.id]), gaps = nums(one.g), values = nums(one.v);
    if (!isDay(one.from) || !values.length || gaps.length !== values.length || gaps[0] !== 0 || gaps.some((g, k) => !Number.isInteger(g) || (k > 0 && g <= 0))) continue;
    let n = dayNo(one.from);
    const list = values.map((v, k) => ({ date: dateOfNo((n += gaps[k])), v }));
    lines[s.id] = s.kind === "step" ? daily(list) : list;
  }
  const events = (Array.isArray(r.events) ? r.events : []).map(obj).filter((e) => isDay(e.date) && typeof e.name === "string" && Object.hasOwn(EVENT_KINDS, String(e.kind)))
    .map((e) => ({ date: String(e.date), time: typeof e.time === "string" && /^\d\d:\d\d$/.test(e.time) ? e.time : "", kind: String(e.kind), name: String(e.name), sure: e.sure === true, note: typeof e.note === "string" ? e.note : "" }));
  return Number.isNaN(at) || (!Object.keys(lines).length && !events.length) ? null : { at, lines, events };
}

// ---- 기간 ----
export const RANGES = [["1w", "1주"], ["1m", "1개월"], ["3m", "3개월"], ["1y", "1년"], ["5y", "5년"], ["10y", "10년"]] as const;
export type Range = (typeof RANGES)[number][0];
export const rangeOf = (x: unknown): Range => RANGES.find((r) => r[0] === x)?.[0] || "3m";

/** 기간이 시작하는 날. 달력으로 세요 (3월 31일의 한 달 전은 2월 말일) */
export function startOf(end: string, range: Range): string {
  if (range === "1w") return dateOfNo(dayNo(end) - 7);
  const months = { "1m": 1, "3m": 3, "1y": 12, "5y": 60, "10y": 120 }[range];
  const [y, m, d] = end.split("-").map(Number), to = new Date(Date.UTC(y, m - 1 - months, 1));
  const last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), Math.min(d, last))).toISOString().slice(0, 10);
}
/** 그 기간의 값들. 시작하는 날이 쉬는 날이면 바로 앞 거래일부터 (그래야 한 달 전과 견줄 수 있어요)
 * full: 자료가 기간을 다 채우는지 */
export function cut(list: Point[], range: Range): { list: Point[]; full: boolean } {
  if (!list.length) return { list, full: false };
  const from = startOf(list[list.length - 1].date, range);
  let k = list.findIndex((p) => p.date > from);
  if (k < 0) k = list.length - 1;
  return { list: list.slice(Math.max(0, k - 1)), full: k > 0 };
}

/** 한 달에 한 번 나오는 지표는 1년보다 짧게 보면 점 한두 개라서, 1년부터 보여줘요 */
export const rangeFor = (s: Series, range: Range): Range => (s.kind === "month" && ["1w", "1m", "3m"].includes(range) ? "1y" : range);
export const rangeName = (range: Range) => RANGES.find((r) => r[0] === range)![1];

// ---- 글자 ----
export const valueOf = (s: Series, v: number) => show(v, s.unit, s.digits);
/** 달라진 폭. 금리 · 물가처럼 이미 %인 것은 %포인트로, 나머지는 몇 %인지 */
export function diffOf(s: Series, from: number, to: number): { text: string; way: "up" | "down" | "same" } {
  const pt = s.unit === "%", d = pt ? to - from : (to / from - 1) * 100, digits = pt ? s.digits : 2, n = Math.round(d * 10 ** digits) / 10 ** digits;
  return n === 0 ? { text: "변동 없음", way: "same" } : { text: show(n, pt ? "%포인트" : "%", digits, true), way: n > 0 ? "up" : "down" };
}
/** 이름 밑의 날짜: 거래일 "12/31" · 월 지표 "11월" · 정책금리는 그 금리가 된 날 "11/26부터" (1년이 넘었으면 연도도) */
export function stampOf(s: Series, list: Point[]): string {
  const last = list[list.length - 1];
  if (s.kind === "month") return `${Number(last.date.slice(5, 7))}월`;
  if (s.kind === "day") return mdOf(last.date);
  let k = list.length - 1;
  while (k > 0 && list[k - 1].v === last.v) k--;
  const on = list[k].date;
  return k ? `${dayNo(last.date) - dayNo(on) < 365 ? "" : `${on.slice(0, 4)}년 `}${mdOf(on)}부터` : "";
}
/** 바로 앞 값과 견준 것: 앞 거래일 · 앞 달 · 정책금리는 바로 앞 금리. 앞 달 값이 빠졌으면 두 달 전과 견주지 않고 비워요 */
export function stepOf(s: Series, list: Point[]) {
  const last = list[list.length - 1], rest = list.slice(0, -1);
  const was = s.kind === "step" ? [...rest].reverse().find((p) => p.v !== last.v) : rest[rest.length - 1];
  return was && !(s.kind === "month" && dayNo(last.date) - dayNo(was.date) > 31) ? diffOf(s, was.v, last.v) : null;
}
/** 그래프에서 짚은 날 */
export const dayText = (s: Series, date: string) => (s.kind === "month" ? `${date.slice(0, 4)}년 ${Number(date.slice(5, 7))}월` : `${date.slice(0, 4)}. ${Number(date.slice(5, 7))}. ${Number(date.slice(8, 10))}.`);
/** 거래일마다 나오는 값이 이만큼(날) 안 들어오면 알려줘요. 유가는 원래 며칠 늦고 연휴도 있어서 넉넉하게 */
export const LATE = 12;
export const isLate = (s: Series, list: Point[], today: string) => dayNo(today) - dayNo(list[list.length - 1].date) > { day: LATE, step: 45, month: 110 }[s.kind];

/** 그래프의 자리. x는 날짜에 맞춰서(쉬는 날과 한 주에 하나인 옛 값도 제자리), y는 눈금 안에서 (0~100) */
export function placeOf(list: Point[], lo: number, hi: number) {
  const a = dayNo(list[0].date), all = dayNo(list[list.length - 1].date) - a || 1;
  return list.map((p) => ({ x: ((dayNo(p.date) - a) / all) * 100, y: 100 - ((p.v - lo) / (hi - lo || 1)) * 100 }));
}
/** 짚은 자리(0~100)에서 가장 가까운 값 */
export const nearest = (xs: { x: number }[], x: number) => xs.reduce((best, p, k) => (Math.abs(p.x - x) < Math.abs(xs[best].x - x) ? k : best), 0);

/** 묶음마다 보여줄 것. 값을 직접 받은 지표가 있으면 같은 지수의 위젯은 빼요 */
export const groupsOf = (lines: Lines) => (GROUPS as string[]).map((name) => ({
  name,
  embeds: (EMBEDS as Embed[]).filter((e) => e.group === name && !(e.instead && lines[e.instead])),
  series: (SERIES as Series[]).filter((s) => s.group === name && lines[s.id])
})).filter((g) => g.embeds.length || g.series.length);

// ---- 일정 ----
const seoul = (now: number) => new Date(now + 9 * 3600_000).toISOString();
export const todayOf = (now = Date.now()) => seoul(now).slice(0, 10);
/** 오늘부터의 일정을 날마다 묶어요. kind가 비면 모두 */
export function agenda(events: Event[], kind = "", now = Date.now()): { date: string; left: number; list: Event[] }[] {
  const today = todayOf(now), by = new Map<string, Event[]>();
  for (const e of events) if (e.date >= today && (!kind || e.kind === kind)) by.set(e.date, [...(by.get(e.date) || []), e]);
  return [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, list]) => ({ date, left: dayNo(date) - dayNo(today), list }));
}
/** 가장 가까운 날의 일정. 오늘 것 중 시각이 지난 건 빼고, 금리 결정을 먼저 */
export function nextOf(events: Event[], now = Date.now()) {
  const today = todayOf(now), time = seoul(now).slice(11, 16), rank = ["rate", "stat", "earn"];
  const day = agenda(events.filter((e) => e.date !== today || !e.time || e.time > time), "", now)[0];
  return day && { ...day, list: [...day.list].sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind)) };
}
/** 오늘 일정 중 시각이 지난 것 */
export const isPast = (e: Event, now = Date.now()) => !!e.time && `${e.date}T${e.time}` <= seoul(now).slice(0, 16);
export const leftText = (n: number) => (n === 0 ? "오늘" : n === 1 ? "내일" : `${n}일 뒤`);

// ---- 위젯 ----
/** TradingView 작은 그래프의 주소. 색은 앱과 같게 (index.css의 --acc) */
export function embedUrl(symbol: string, range: Range, dark: boolean): string {
  const dateRange = { "1w": "7D", "1m": "1M", "3m": "3M", "1y": "12M", "5y": "60M", "10y": "120M" }[range];
  const look = dark ? { colorTheme: "dark", trendLineColor: "#86c9c2", underLineColor: "rgba(134,201,194,0.2)" } : { colorTheme: "light", trendLineColor: "#1c625e", underLineColor: "rgba(28,98,94,0.15)" };
  return `https://www.tradingview-widget.com/embed-widget/mini-symbol-overview/?locale=kr#${encodeURIComponent(JSON.stringify({ symbol, width: "100%", height: "100%", dateRange, ...look, underLineBottomColor: "rgba(28,98,94,0)", isTransparent: true, autosize: true }))}`;
}

// ---- 받아오기 ----
const URL_NOW = "https://raw.githubusercontent.com/usagii809/news-briefing/market/now.json", KEY = "news-briefing:market";
/** done: 한 번이라도 물어봤는지 */
export interface MarketState { m: Market | null; done: boolean; failed: boolean }
const kept = (): Market | null => { try { return read(JSON.parse(localStorage.getItem(KEY) || "null")); } catch { return null; } };
let state: MarketState | null = null, last = 0;
const now = () => (state ??= { m: kept(), done: false, failed: false });
const subs = new Set<() => void>();
const set = (s: MarketState) => { state = s; subs.forEach((f) => f()); };
export const useMarket = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, now);

/** 받아 둔 게 있으면 그걸 먼저 보여주고 새로 받아요. force: 새로고침을 눌렀을 때 (GitHub이 5분 동안 같은 답을 줘서 시각을 붙여요) */
export async function loadMarket(force = false) {
  if (!force && Date.now() - last < 5 * 60_000) return;
  const mine = (last = Date.now());
  if (now().failed) set({ ...now(), failed: false });
  try {
    const res = await fetch(force ? `${URL_NOW}?t=${last}` : URL_NOW, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(String(res.status));
    const raw: unknown = await res.json(), m = read(raw);
    if (!m) throw new Error("모양이 달라요");
    if (mine !== last) return; // 그사이 새로 물어본 것이 있으면 늦게 온 옛 답은 버려요
    try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch { /* 못 적어도 화면은 나와요 */ }
    set({ m, done: true, failed: false });
  } catch { if (mine === last) { last = 0; set({ ...now(), done: true, failed: true }); } }
}
export const watchMarket = () => keepAsking(() => void loadMarket());
