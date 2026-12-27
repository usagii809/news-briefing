// 뉴스 받아오기. 목록(index.json)은 열 때마다 새로, 하루치 · 한 달치는 볼 때만 받아요
import { useSyncExternalStore } from "react";
import type { Briefing, NewsIndex, Seen, TermData } from "./types";

export interface NewsState {
  index: NewsIndex | null;
  days: ReadonlyMap<string, Briefing>;
  terms: TermData[];
  /** 마지막으로 목록을 받으려다 실패했어요 (저장해 둔 목록으로 보여주는 중) */
  stale: boolean;
  /** 이 날짜는 받지 못했어요 */
  lost: ReadonlySet<string>;
  /** 지난 뉴스까지 전부 받았어요 (검색 · 백업) */
  full: boolean;
}

const KEY = "news-briefing:index";
const saved = (): NewsIndex | null => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "null") as NewsIndex | null; return Array.isArray(v?.days) && Array.isArray(v?.months) ? v : null; } catch { return null; }
};
let state: NewsState = { index: saved(), days: new Map(), terms: [], stale: false, lost: new Set(), full: false };
const subs = new Set<() => void>();
const set = (s: Partial<NewsState>) => { state = { ...state, ...s }; subs.forEach((f) => f()); };
export const getNews = () => state;
export const useNews = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getNews);

async function get<T>(path: string, init?: RequestInit): Promise<T> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15_000);
  try {
    const res = await fetch(`./data/${path}`, { ...init, signal: stop.signal });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as T;
  } finally { clearTimeout(timer); }
}

const vOf = new Map<string, string>(); // 받아둔 날의 내용 번호 (그날 뉴스가 고쳐지면 다시 받으려고)
let checking: Promise<void> | null = null, checkedAt = 0, termsV = "";

/** 새 뉴스가 있는지 확인해요 (캐시 없이) */
export function refresh(): Promise<void> {
  return (checking ??= (async () => {
    try {
      const index = await get<NewsIndex>(`index.json?t=${Date.now()}`, { cache: "no-store" });
      checkedAt = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify(index)); } catch { /* 못 적어도 화면은 나와요 */ }
      const same = JSON.stringify(index) === JSON.stringify(state.index);
      if (!same || state.stale || state.lost.size) set({ index: same ? state.index : index, stale: false, lost: new Set(), full: same && state.full });
    } catch { set({ stale: true }); }
    checking = null;
    void loadTerms();
  })());
}

async function loadTerms() {
  const v = state.index?.terms;
  if (!v || v === termsV) return;
  termsV = v;
  try { set({ terms: await get(`terms.json?v=${v}`) }); } catch { termsV = ""; }
}

/** 그 용어가 나온 뉴스 전부 (최신이 먼저) */
export const loadSeen = (t: TermData): Promise<Seen[]> => (t.all ? get<Seen[]>(t.all) : Promise.resolve(t.seen || []));

const asking = new Set<string>();
/** 하루치 받기 (이미 최신이면 아무것도 안 해요) */
export async function loadDay(date: string) {
  const ref = state.index?.days.find((d) => d.date === date);
  if (!ref || vOf.get(date) === ref.v || asking.has(date) || state.lost.has(date)) return;
  asking.add(date);
  try {
    const b = await get<Briefing>(`d/${date}.json?v=${ref.v}`);
    vOf.set(date, ref.v);
    set({ days: new Map(state.days).set(date, b) });
  } catch { set({ lost: new Set(state.lost).add(date) }); }
  asking.delete(date);
}
/** 받지 못한 날 다시 받기 */
export function retry() { set({ lost: new Set() }); void refresh(); }

let filling: Promise<boolean> | null = null;
/** 지난 뉴스 전부 받기 (달마다 한 번에, 최신 달부터). 다 받았으면 true */
export function loadAll(): Promise<boolean> {
  return (filling ??= (async () => {
    let ok = true;
    const index = state.index;
    if (!index) ok = false;
    else if (!state.full) {
      try {
        for (const { m, v } of index.months) {
          const need = index.days.filter((d) => d.date.startsWith(m) && vOf.get(d.date) !== d.v);
          if (!need.length) continue;
          const list = await get<Briefing[]>(`m/${m}.json?v=${v}`);
          const days = new Map(state.days);
          for (const b of list) { days.set(b.date, b); const r = need.find((d) => d.date === b.date); if (r) vOf.set(b.date, r.v); }
          set({ days });
        }
        ok = state.index === index;
        if (ok) set({ full: true });
      } catch { ok = false; }
    }
    filling = null;
    return ok;
  })());
}

/** 앱을 열 때 · 다시 볼 때 · 15분마다 새 뉴스를 확인해요 */
export function startNews() {
  void refresh();
  const again = () => { if (document.visibilityState === "visible" && Date.now() - checkedAt > 60_000) void refresh(); };
  document.addEventListener("visibilitychange", again);
  window.addEventListener("online", () => retry());
  setInterval(again, 15 * 60_000);
}
