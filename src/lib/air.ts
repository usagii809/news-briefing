// 대기질 · 기상특보. GitHub Actions가 받아 둔 파일(weather 가지의 now.json)만 읽어요 (scripts/weather.mjs)
import { useSyncExternalStore } from "react";
import { keepAsking } from "./weather";

export interface Dust { v: number; g: number }
/** at: 측정소, road: 도로 옆 측정소인지, time: 측정한 시각 */
export interface Air { at: string; road: boolean; time: string; pm10: Dust | null; pm25: Dust | null }
export interface Warn { name: string; note: string }
/** null: 못 받았거나 오래돼서 모름. 특보가 없는 것([])과 달라요. noAir: 받기는 했는데 이 도시 측정소의 값이 비어 있음 */
export interface Outside { air: Air | null; noAir: boolean; warns: Warn[] | null; warnTime: string }

const URL_NOW = "https://raw.githubusercontent.com/usagii809/news-briefing/weather/now.json";
const HOUR = 3600_000, AIR_KEEP = 4 * HOUR, WARN_KEEP = 3 * HOUR;
export const GRADES = ["좋음", "보통", "나쁨", "매우 나쁨"];

const obj = (x: unknown) => (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
const seoul = (t: unknown) => (typeof t === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t) ? Date.parse(`${t}:00+09:00`) : NaN);
const dust = (x: unknown): Dust | null => { const { v, g } = obj(x); return typeof v === "number" && typeof g === "number" && GRADES[g - 1] ? { v, g } : null; };

/** 받은 파일에서 이 도시 것만. 대기질은 측정한 지 4시간, 특보는 받은 지 3시간이 넘으면 모르는 걸로 해요 */
export function readOutside(raw: unknown, city: string, now = Date.now()): Outside {
  const a = obj(obj(obj(obj(raw).air).city)[city]), w = obj(obj(raw).warn);
  const pm10 = dust(a.pm10), pm25 = dust(a.pm25);
  const air = now - seoul(a.time) < AIR_KEEP && typeof a.at === "string" && (pm10 || pm25) ? { at: a.at, road: a.road === true, time: a.time as string, pm10, pm25 } : null;
  const noAir = !air && now - Date.parse(String(obj(obj(raw).air).at)) < WARN_KEEP;
  if (!(now - Date.parse(String(w.at)) < WARN_KEEP) || Number.isNaN(seoul(w.time)) || !w.city) return { air, noAir, warns: null, warnTime: "" };
  const list = obj(w.city)[city];
  return { air, noAir, warns: Array.isArray(list) ? list.filter((x): x is Warn => typeof obj(x).name === "string" && typeof obj(x).note === "string") : [], warnTime: w.time as string };
}
/** "2026-12-28T00:00" → "12월 28일 0시", 분이 있으면 "0시 30분" */
export const clockOf = (t: string, day = true) => `${day ? `${Number(t.slice(5, 7))}월 ${Number(t.slice(8, 10))}일 ` : ""}${Number(t.slice(11, 13))}시${t.slice(14) === "00" ? "" : ` ${Number(t.slice(14))}분`}`;

let raw: unknown = null, state: { raw: unknown; done: boolean; failed: boolean } = { raw, done: false, failed: false }, last = 0;
const subs = new Set<() => void>();
const set = (failed: boolean) => { state = { raw, done: true, failed }; subs.forEach((f) => f()); };
/** done: 한 번이라도 물어봤는지 (아직이면 "못 불러왔어요"를 안 보여줘요) */
export const useOutside = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

/** force: 새로고침을 눌렀을 때. GitHub이 5분 동안 같은 답을 줘서, 주소 뒤에 시각을 붙여 새로 받아요 */
export async function loadOutside(force = false) {
  if (!force && Date.now() - last < 5 * 60_000) return;
  last = Date.now();
  let failed = false;
  try {
    const res = await fetch(force ? `${URL_NOW}?t=${last}` : URL_NOW, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(String(res.status));
    raw = await res.json();
  } catch { last = 0; failed = true; } // 받아 둔 게 있으면 오래될 때까지는 그걸 써요
  set(failed);
}
export const watchOutside = () => keepAsking(() => void loadOutside());
