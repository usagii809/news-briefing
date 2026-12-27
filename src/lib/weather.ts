// 오늘 날씨. Open-Meteo(무료 · 키 없음)에서 고른 도시 것만 받아요. 휴대폰 위치는 안 물어봐요
import { useSyncExternalStore } from "react";
import { WD } from "./brief";

/** 설정에서 고르는 도시. 처음엔 맨 앞(서울) */
export const CITIES: [name: string, lat: number, lon: number][] = [
  ["서울", 37.57, 126.98], ["인천", 37.46, 126.71], ["수원", 37.26, 127.03], ["춘천", 37.88, 127.73], ["강릉", 37.75, 128.88],
  ["청주", 36.64, 127.49], ["세종", 36.48, 127.29], ["대전", 36.35, 127.38], ["전주", 35.82, 127.15], ["광주", 35.16, 126.85],
  ["대구", 35.87, 128.6], ["포항", 36.02, 129.34], ["울산", 35.54, 129.31], ["부산", 35.18, 129.08], ["창원", 35.23, 128.68], ["제주", 33.5, 126.53]
];
export const cityOf = (s: unknown) => CITIES.find((c) => c[0] === s)?.[0] || CITIES[0][0];

export type Sky = "sun" | "moon" | "cloud" | "fog" | "rain" | "snow" | "storm";
export interface Hour { time: string; temp: number; code: number; day: boolean; prob: number | null }
export interface Day { date: string; code: number; min: number; max: number; prob: number | null }
/** hours: 오늘 0시부터 내일 24시까지 49개. days: 오늘부터 일주일 */
export interface Weather { time: string; temp: number; feels: number; code: number; day: boolean; hours: Hour[]; days: Day[] }

/** 날씨 번호(WMO)를 우리말로 */
export function nameOf(code: number): string {
  if (code <= 1) return "맑음";
  if (code === 2) return "구름 조금";
  if (code === 3) return "흐림";
  if (code === 45 || code === 48) return "안개";
  if (code === 56 || code === 57 || code === 66 || code === 67) return "어는 비";
  if (code >= 51 && code <= 55) return "이슬비";
  if (code >= 80 && code <= 82) return "소나기";
  if (code >= 95) return "천둥번개";
  return wetOf(code) || "흐림";
}
/** 비인지 눈인지. 둘 다 아니면 빈 글자 */
export const wetOf = (code: number): "" | "비" | "눈" => ((code >= 71 && code <= 77) || code === 85 || code === 86 ? "눈" : code >= 51 ? "비" : "");
export const skyOf = (code: number, day: boolean): Sky =>
  code <= 1 ? (day ? "sun" : "moon") : code === 45 || code === 48 ? "fog" : code >= 95 ? "storm" : wetOf(code) === "눈" ? "snow" : wetOf(code) ? "rain" : "cloud";
export const deg = (n: number) => `${Math.round(n) || 0}°`;

export const urlOf = (city: string) => {
  const [, lat, lon] = CITIES.find((c) => c[0] === city) || CITIES[0];
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,is_day&hourly=temperature_2m,weather_code,is_day,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=7`;
};

const HOURS = 49;
/** 받은 값 읽기. 하나라도 숫자가 아니면 틀린 날씨를 보여주지 않게 버려요 (강수확률은 없어도 되고, 뒤쪽 날이 비었으면 그 앞까지만) */
export function read(raw: unknown): Weather | null {
  try {
    const { current: c, hourly: h, daily: d } = raw as { current: Record<string, unknown>; hourly: Record<string, unknown[]>; daily: Record<string, unknown[]> };
    const num = (x: unknown) => { if (typeof x !== "number" || !Number.isFinite(x)) throw new Error("숫자가 아니에요"); return x; };
    const text = (x: unknown, like: RegExp) => { if (typeof x !== "string" || !like.test(x)) throw new Error("날짜가 아니에요"); return x; };
    const maybe = (x: unknown) => (typeof x === "number" ? x : null);
    const time = text(c.time, TIME), temp = num(c.temperature_2m), today = time.slice(0, 10);
    const hours = [...Array(HOURS).keys()].map((k): Hour => ({ time: text(h.time[k], TIME), temp: num(h.temperature_2m[k]), code: num(h.weather_code[k]), day: h.is_day[k] === 1, prob: maybe(h.precipitation_probability?.[k]) }));
    const days: Day[] = [];
    for (let k = 0; k < d.time.length; k++) {
      try { days.push({ date: text(d.time[k], DATE), code: num(d.weather_code[k]), min: num(d.temperature_2m_min[k]), max: num(d.temperature_2m_max[k]), prob: maybe(d.precipitation_probability_max?.[k]) }); } catch { break; }
    }
    if (hours[0].time !== `${today}T00:00` || days[0]?.date !== today) return null;
    // 지금 기온이 오늘의 최저 · 최고를 벗어나 보이지 않게
    days[0] = { ...days[0], min: Math.min(days[0].min, temp), max: Math.max(days[0].max, temp) };
    return { time, temp, feels: num(c.apparent_temperature), code: num(c.weather_code), day: c.is_day === 1, hours, days };
  } catch { return null; }
}
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/, DATE = /^\d{4}-\d\d-\d\d$/;

/** 오늘 0시부터 몇 시간 지났는지 (23:30이면 23.5) */
export const nowAt = (w: Weather) => Number(w.time.slice(11, 13)) + Number(w.time.slice(14)) / 60;

/** 아이콘. 날씨와 강수확률은 따로 계산된 값이라, 비 올 확률이 절반을 넘는데 해나 달이면 구름으로 */
export const iconOf = (x: { code: number; prob: number | null }, day = true): Sky => {
  const s = skyOf(x.code, day);
  return (s === "sun" || s === "moon") && (x.prob ?? 0) >= 50 ? "cloud" : s;
};
/** 강수확률 글자. 20%부터, 비 · 눈 예보면 더 낮아도 */
export const probOf = (x: { code: number; prob: number | null }) => (x.prob && (x.prob >= 20 || wetOf(x.code)) ? `${Math.round(x.prob)}%` : "");

const wdOf = (date: string) => WD[new Date(`${date}T00:00:00Z`).getUTCDay()];
/** 날짜 이름: 오늘 · 내일 · 화 */
export const dayName = (k: number, date: string) => (k === 0 ? "오늘" : k === 1 ? "내일" : wdOf(date));
/** 짧은 날짜: 12/28 */
export const mdOf = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
/** 긴 날짜: 내일 12월 28일 (월) */
export const dateOf = (k: number, date: string) => `${dayName(k, date)} ${mdOf(date).replace("/", "월 ")}일 (${wdOf(date)})`;

/** 앞으로 24시간 안의 비나 눈 소식 한 줄. 없으면 빈 글자 */
export function noteOf(w: Weather): string {
  if (wetOf(w.code)) return `지금 ${wetOf(w.code)} 예보가 있어요.`;
  const now = nowAt(w), k = w.hours.findIndex((x, i) => i > now && i <= now + 24 && wetOf(x.code) && (x.prob === null || x.prob >= 30));
  if (k < 0) return "";
  const kind = wetOf(w.hours[k].code), hour = k > 24 ? k - 24 : k;
  const part = hour < 6 ? "새벽" : hour < 12 ? "오전" : hour === 12 ? "낮" : hour < 18 ? "오후" : hour < 21 ? "저녁" : "밤";
  return `${k > 24 ? "내일 " : ""}${part} ${hour > 12 ? hour - 12 : hour}시쯤 ${kind}${kind === "비" ? "가" : "이"} 올 수 있어요.`;
}

// ---- 받아오기 ----
const KEY = "news-briefing:weather", AGAIN = 15 * 60_000, KEEP = 2 * 3600_000;
/** raw: 받은 그대로. at: 받은 시각 */
interface Kept { city: string; at: number; raw: unknown }
export interface WeatherState { city: string; w: Weather | null; at: number; failed: boolean }

/** 받은 지 두 시간이 넘었거나 날이 바뀌었으면 안 써요 */
export function fresh(w: Weather | null, at: number, now = Date.now()): w is Weather {
  return !!w && now >= at && now - at < KEEP && w.time.slice(0, 10) === new Date(now + 9 * 3600_000).toISOString().slice(0, 10);
}
const kept = (city: string): WeatherState => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null") as Kept | null, w = v?.city === city ? read(v.raw) : null;
    if (v && fresh(w, v.at)) return { city, w, at: v.at, failed: false };
  } catch { /* 없으면 새로 받아요 */ }
  return { city, w: null, at: 0, failed: false };
};
let state: WeatherState = { city: "", w: null, at: 0, failed: false };
const subs = new Set<() => void>();
const set = (s: WeatherState) => { state = s; subs.forEach((f) => f()); };
export const useWeather = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

let asking = "";
/** 받은 지 15분이 안 됐으면 그대로 써요 */
export async function loadWeather(city: string): Promise<void> {
  if (state.city !== city) set(kept(city));
  if (asking === city || (state.w && Date.now() - state.at < AGAIN && fresh(state.w, state.at))) return;
  asking = city;
  if (state.failed) set({ ...state, failed: false });
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15_000);
  let raw: unknown = null;
  try {
    const res = await fetch(urlOf(city), { signal: stop.signal });
    if (res.ok) raw = await res.json();
  } catch { /* 아래에서 실패로 알려요 */ }
  clearTimeout(timer);
  if (asking === city) asking = "";
  if (state.city !== city) return; // 받는 사이에 도시를 바꿨어요
  const w = read(raw), at = Date.now();
  if (fresh(w, at)) {
    try { localStorage.setItem(KEY, JSON.stringify({ city, at, raw } satisfies Kept)); } catch { /* 못 적어도 화면은 나와요 */ }
    set({ city, w, at, failed: false });
  } else set(fresh(state.w, state.at) ? { ...state, failed: true } : { city, w: null, at: 0, failed: true });
}

/** 열 때 · 다시 볼 때 · 연결됐을 때 · 15분마다. 돌려준 걸 부르면 멈춰요 */
export function watchWeather(city: string): () => void {
  const go = () => { if (document.visibilityState === "visible") void loadWeather(city); };
  go();
  document.addEventListener("visibilitychange", go);
  window.addEventListener("online", go);
  const timer = window.setInterval(go, AGAIN);
  return () => { document.removeEventListener("visibilitychange", go); window.removeEventListener("online", go); window.clearInterval(timer); };
}
