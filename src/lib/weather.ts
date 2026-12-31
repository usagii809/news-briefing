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
/** feels: 체감온도, rain: 비 mm, snow: 눈 cm (그 시각까지 한 시간 동안), gust: 순간풍속 m/s. 없으면 null */
export interface Hour { time: string; temp: number; code: number; day: boolean; prob: number | null; feels: number | null; rain: number | null; snow: number | null; gust: number | null }
/** cold ~ warm: 체감온도의 최저 · 최고 */
export interface Day { date: string; code: number; min: number; max: number; prob: number | null; cold: number | null; warm: number | null; rain: number | null; snow: number | null }
/** hours: 오늘 0시부터 내일 24시까지 49개. days: 오늘부터 일주일. wind: 지금 풍속 m/s, before: 어제 이맘때 기온 */
export interface Weather { time: string; temp: number; feels: number; code: number; day: boolean; wind: number | null; before: number | null; hours: Hour[]; days: Day[] }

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
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&hourly=temperature_2m,weather_code,is_day,precipitation_probability,apparent_temperature,precipitation,snowfall,wind_gusts_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,apparent_temperature_max,apparent_temperature_min,precipitation_sum,snowfall_sum&wind_speed_unit=ms&timezone=Asia%2FSeoul&forecast_days=7&past_days=1`;
};

const HOURS = 49;
/** 받은 강수량(mm)은 눈 녹은 물까지 합친 값이라 비만 남겨요 (Open-Meteo 기준: 눈 7cm = 물 10mm) */
const rainOf = (all: number | null, snow: number | null) => (all === null ? null : Math.max(0, all - (snow ?? 0) / 0.7));
/** 받은 값 읽기. 하나라도 숫자가 아니면 틀린 날씨를 보여주지 않게 버려요 (강수확률은 없어도 되고, 뒤쪽 날이 비었으면 그 앞까지만) */
export function read(raw: unknown): Weather | null {
  try {
    const { current: c, hourly: h, daily: d } = raw as { current: Record<string, unknown>; hourly: Record<string, unknown[]>; daily: Record<string, unknown[]> };
    const num = (x: unknown) => { if (typeof x !== "number" || !Number.isFinite(x)) throw new Error("숫자가 아니에요"); return x; };
    const text = (x: unknown, like: RegExp) => { if (typeof x !== "string" || !like.test(x)) throw new Error("날짜가 아니에요"); return x; };
    const maybe = (x: unknown) => (typeof x === "number" ? x : null);
    const time = text(c.time, TIME), temp = num(c.temperature_2m), today = time.slice(0, 10);
    // 어제 것부터 와요 (past_days=1): 시간은 24칸, 날은 한 칸 뒤가 오늘
    const hours = [...Array(HOURS).keys()].map((i): Hour => {
      const k = i + 24, snow = maybe(h.snowfall?.[k]);
      return { time: text(h.time[k], TIME), temp: num(h.temperature_2m[k]), code: num(h.weather_code[k]), day: h.is_day[k] === 1, prob: maybe(h.precipitation_probability?.[k]), feels: maybe(h.apparent_temperature?.[k]), rain: rainOf(maybe(h.precipitation?.[k]), snow), snow, gust: maybe(h.wind_gusts_10m?.[k]) };
    });
    const days: Day[] = [];
    for (let k = 1; k < d.time.length; k++) {
      const snow = maybe(d.snowfall_sum?.[k]);
      try { days.push({ date: text(d.time[k], DATE), code: num(d.weather_code[k]), min: num(d.temperature_2m_min[k]), max: num(d.temperature_2m_max[k]), prob: maybe(d.precipitation_probability_max?.[k]), cold: maybe(d.apparent_temperature_min?.[k]), warm: maybe(d.apparent_temperature_max?.[k]), rain: rainOf(maybe(d.precipitation_sum?.[k]), snow), snow }); } catch { break; }
    }
    if (hours[0].time !== `${today}T00:00` || days[0]?.date !== today) return null;
    // 지금 기온이 오늘의 최저 · 최고를 벗어나 보이지 않게
    days[0] = { ...days[0], min: Math.min(days[0].min, temp), max: Math.max(days[0].max, temp) };
    const now = Number(time.slice(11, 13)), a = maybe(h.temperature_2m[now]), b = maybe(h.temperature_2m[now + 1]);
    const before = a === null || b === null ? null : a + (b - a) * (Number(time.slice(14)) / 60);
    return { time, temp, feels: num(c.apparent_temperature), code: num(c.weather_code), day: c.is_day === 1, wind: maybe(c.wind_speed_10m), before, hours, days };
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

/** 비 · 눈의 양: "3cm" · "0.4mm". 0.1이 안 되면 빈 글자 */
export function amountOf(x: { rain: number | null; snow: number | null }): string {
  const say = (n: number, unit: string) => `${n < 9.95 ? Number(n.toFixed(1)) : Math.round(n)}${unit}`;
  return (x.snow ?? 0) >= 0.05 ? say(x.snow!, "cm") : (x.rain ?? 0) >= 0.05 ? say(x.rain!, "mm") : "";
}
/** 어제 이맘때와 견준 말 */
export function versusOf(w: Weather): string {
  if (w.before === null) return "";
  const n = Math.round(w.temp - w.before);
  return n === 0 ? "어제 이맘때와 비슷해요" : `어제 이맘때보다 ${Math.abs(n)}도 ${n < 0 ? "낮아요" : "높아요"}`;
}

/** 시간 이름: k는 오늘 0시부터 센 시각. "밤 9시" · "내일 새벽 1시" */
function whenOf(k: number): string {
  const hour = k > 24 ? k - 24 : k;
  const part = hour < 6 ? "새벽" : hour < 12 ? "오전" : hour === 12 ? "낮" : hour < 18 ? "오후" : hour < 21 ? "저녁" : "밤";
  return `${k > 24 ? "내일 " : ""}${part} ${hour > 12 ? hour - 12 : hour}시`;
}
/** 앞으로 24시간 */
const soon = (w: Weather) => { const now = nowAt(w); return w.hours.map((x, k) => ({ x, k })).filter(({ k }) => k > now && k <= now + 24); };

/** 앞으로 24시간 안의 비나 눈 소식 한 줄. 없으면 빈 글자 */
export function noteOf(w: Weather): string {
  const next = soon(w), sum = (f: (h: Hour) => number | null) => next.reduce((n, { x }) => n + (f(x) ?? 0), 0);
  const snow = amountOf({ rain: 0, snow: sum((h) => h.snow) }), rain = amountOf({ rain: sum((h) => h.rain), snow: 0 });
  const much = snow || rain ? ` 24시간 동안 ${[snow && `눈 ${snow}`, rain && `비 ${rain}`].filter(Boolean).join(", ")} 예상이에요.` : "";
  if (wetOf(w.code)) return `지금 ${wetOf(w.code)} 예보가 있어요.${much}`;
  const one = next.find(({ x }) => wetOf(x.code) && (x.prob === null || x.prob >= 30));
  if (!one) return "";
  const kind = wetOf(one.x.code);
  return `${whenOf(one.k)}쯤 ${kind}${kind === "비" ? "가" : "이"} 올 수 있어요.${much}`;
}
/** 앞으로 24시간 안에 순간풍속이 초속 15m를 넘으면 한 줄 */
export function windOf(w: Weather): string {
  const top = soon(w).reduce<{ x: Hour; k: number } | null>((a, b) => ((b.x.gust ?? 0) > (a?.x.gust ?? 0) ? b : a), null);
  return top && (top.x.gust ?? 0) >= 15 ? `${whenOf(top.k)}쯤 바람이 순간 초속 ${Math.round(top.x.gust!)}m까지 강해질 수 있어요.` : "";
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
/** 받은 지 15분이 안 됐으면 그대로 써요. force: 새로고침을 눌러서 바로 다시 받아요 */
export async function loadWeather(city: string, force = false): Promise<void> {
  if (state.city !== city) set(kept(city));
  if (asking === city || (!force && state.w && Date.now() - state.at < AGAIN && fresh(state.w, state.at))) return;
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

/** 열 때 · 다시 볼 때 · 연결됐을 때 · 15분마다. 돌려준 걸 부르면 멈춰요 (대기질 · 특보도 같이 써요: air.ts) */
export function keepAsking(ask: () => void): () => void {
  const go = () => { if (document.visibilityState === "visible") ask(); };
  go();
  document.addEventListener("visibilitychange", go);
  window.addEventListener("online", go);
  const timer = window.setInterval(go, AGAIN);
  return () => { document.removeEventListener("visibilitychange", go); window.removeEventListener("online", go); window.clearInterval(timer); };
}
export const watchWeather = (city: string) => keepAsking(() => void loadWeather(city));
