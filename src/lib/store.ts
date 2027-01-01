// 이 기기의 기록: 읽음 · 스크랩 · 설정 (localStorage). 로그인한 기기끼리만 일부를 맞춰요 (syncState.ts). 날씨는 고른 도시의 좌표만 보내요 (weather.ts)
import { useSyncExternalStore } from "react";
import { nowName } from "../../scripts/terms.mjs";
import { MOVABLE, kid, sortOf, type Sort } from "./brief";
import { rangeOf, type Range } from "./market";
import type { Item, Saved } from "./types";
import { cityOf } from "./weather";

export interface Mine {
  /** 날짜 → 읽은 기사 번호들. 최근 90일만 */
  read: Record<string, string[]>;
  /** 기사 번호 → 스크랩. 기사 내용째 담아요 */
  saved: Record<string, Saved>;
  hide: string[];
  /** 브리핑에서 접어둔 분야 (용어는 "용어") */
  folded: string[];
  /** 설정에서 옮긴 분야 순서. 처음 순서 그대로면 비어 있어요 */
  order: string[];
  /** 아는 용어 이름들 */
  known: string[];
  /** 용어집 정렬 */
  sort: Sort;
  size: number;
  /** 날씨를 볼 도시 */
  city: string;
  /** 지표 그래프의 기간 */
  range: Range;
}

const KEY = "news-briefing:mine";
const KEEP_DAYS = 90;

/** 저장된 글자를 안전하게 읽어요 (모양이 이상한 칸은 버려요) */
export function clean(raw: string | null): Mine {
  let v: Partial<Mine> | null = null;
  try { v = raw ? (JSON.parse(raw) as Partial<Mine>) : null; } catch { /* 깨졌으면 새로 시작해요 */ }
  const obj = (x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? Object.entries(x) : []);
  const words = (x: unknown) => (Array.isArray(x) ? x.filter((w): w is string => typeof w === "string" && !!w) : []);
  return {
    read: Object.fromEntries(obj(v?.read).filter(([, l]) => Array.isArray(l))),
    saved: Object.fromEntries(obj(v?.saved).filter(([, s]) => (s as Saved)?.item?.title && (s as Saved).date)),
    hide: words(v?.hide),
    folded: words(v?.folded),
    order: words(v?.order),
    known: [...new Set(words(v?.known).map((w): string => nowName(w)))],
    sort: sortOf(v?.sort),
    size: Number(v?.size) || 16,
    city: cityOf(v?.city),
    range: rangeOf(v?.range)
  };
}

export function withRead(m: Mine, date: string, ids: string[]): Mine {
  const read = { ...m.read, [date]: [...new Set([...(m.read[date] || []), ...ids])] };
  for (const k of Object.keys(read).sort().slice(0, -KEEP_DAYS)) delete read[k];
  return { ...m, read };
}

const load = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** 저장된 기록. 없거나 깨졌으면 null */
const stored = (): Mine | null => {
  const raw = load();
  try { const v: unknown = JSON.parse(raw || "null"); return v && typeof v === "object" && !Array.isArray(v) ? clean(raw) : null; } catch { return null; }
};
let mine = stored() || clean(null);
/** 저장하지 못한 변경들. 다음에 저장된 것 위에 다시 얹어서, 화면에서 사라지지 않고 자리가 나면 같이 저장돼요 */
let unsaved: ((m: Mine) => Mine)[] = [];
const redo = (m: Mine) => unsaved.reduce((x, f) => f(x), m);
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());

/** 바꾸고 저장해요. 저장을 못 했으면 false (사생활 보호 모드 · 저장 공간 부족). 화면은 그래도 바뀌어요 */
function change(f: (m: Mine) => Mine, remote = false): boolean {
  // 다른 탭에서 바뀐 게 있을 수 있어서 저장된 것 위에 고쳐요
  // 저장된 게 없거나 깨졌으면 화면에 있는 것 위에 (못 저장한 변경도 이미 들어 있어요)
  const s = stored(), prev = s ? redo(s) : mine;
  mine = f(prev);
  let ok = true;
  try { localStorage.setItem(KEY, JSON.stringify(mine)); unsaved = []; } catch { ok = false; unsaved.push(f); }
  tell();
  if (!remote) local?.(prev, mine);
  return ok;
}

let local: ((prev: Mine, next: Mine) => void) | null = null;
/** 이 기기에서 바꿀 때마다 불러요 (syncState.ts가 올릴 것을 적어둬요) */
export const onLocalChange = (f: typeof local) => { local = f; };
/** 다른 기기에서 온 변경. 다시 올리지 않아요 */
export const applyRemote = (f: (m: Mine) => Mine) => change(f, true);
/** 저장된 기록이 멀쩡히 있는지. 없으면 처음부터 다시 맞춰요 */
export const hasStored = () => !!stored();

export const getMine = () => mine;
export const useMine = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getMine);
export const isRead = (m: Mine, date: string, i: Item) => (m.read[date] || []).includes(kid(date, i));

export function markRead(date: string, items: Item[]): boolean {
  const ids = items.filter((i) => !isRead(mine, date, i)).map((i) => kid(date, i));
  return ids.length ? change((m) => withRead(m, date, ids)) : true;
}
export function toggleSaved(date: string, item: Item): { on: boolean; ok: boolean } {
  const id = kid(date, item), on = !mine.saved[id];
  const ok = change((m) => {
    const saved = { ...m.saved };
    if (on) saved[id] = { date, item, at: new Date().toISOString() }; else delete saved[id];
    return { ...m, saved };
  });
  return { on, ok };
}
export const hideWord = (w: string) => change((m) => ({ ...m, hide: m.hide.includes(w) ? m.hide : [...m.hide, w] }));
export const showWord = (w: string) => change((m) => ({ ...m, hide: m.hide.filter((x) => x !== w) }));
export const toggleFold = (cat: string) => change((m) => ({ ...m, folded: m.folded.includes(cat) ? m.folded.filter((c) => c !== cat) : [...m.folded, cat] }));
export const setOrder = (order: string[]) => change((m) => ({ ...m, order: order.join() === MOVABLE.join() ? [] : order }));
export const toggleKnown = (name: string) => change((m) => ({ ...m, known: m.known.includes(name) ? m.known.filter((x) => x !== name) : [...m.known, name] }));
export const setSort = (sort: Sort) => change((m) => ({ ...m, sort }));
export const setSize = (size: number) => change((m) => ({ ...m, size }));
export const setRange = (range: Range) => change((m) => ({ ...m, range }));
export const setCity = (city: string) => change((m) => ({ ...m, city }));

// 다른 탭에서 바꾸면 따라가요
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) { const s = stored(); if (s) mine = redo(s); else if (!load()) { mine = clean(null); unsaved = []; } tell(); } });
