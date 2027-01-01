// 기기끼리 맞추는 규칙 (계산만). 서버와 주고받는 건 sync.ts
//
// 맞추는 것: 읽음 · 스크랩 · 아는 용어 · 숨긴 주제 · 분야 순서
// 기기마다 따로: 글자 크기 · 날씨 지역 · 지표 기간 · 용어집 정렬 · 접어둔 분야
//
// 서버 문서 (users/{uid}/news/)
//   read-날짜   { ids }              읽은 기사 번호. 더하기만 해요
//   saved-번호  { json } | { gone }  스크랩 하나. 그림 자료에 배열 속 배열이 있어서 글자로 담아요 (Firestore는 못 담아요)
//   marks       { known, hide, order }
// 모든 문서의 u = 서버가 적은 수정 시각
import { RENAMED, nowName } from "../../scripts/terms.mjs";
import { withRead, type Mine } from "./store";
import type { Saved } from "./types";

/** 바뀐 것 하나의 이름: "read:날짜:번호" · "saved:번호" · "known:용어" · "hide:단어" · "order:" */
export type Key = string;
export type Dirty = Record<Key, number>;
export interface RemoteDoc { id: string; data: Record<string, unknown> }
/** 문서 하나에 쓸 것. add · del은 목록에 넣고 빼기, set은 그대로 쓰기 */
export interface Write { id: string; add?: Record<string, string[]>; del?: Record<string, string[]>; set?: Record<string, unknown> }

const LISTS = ["known", "hide"] as const;
const words = (x: unknown): string[] => (Array.isArray(x) ? x.filter((w): w is string => typeof w === "string" && !!w) : []);

/** 이 기기에 있는 것 전부 (처음 로그인할 때 올려요) */
export function keysOf(m: Mine): Key[] {
  return [
    ...Object.entries(m.read).flatMap(([d, ids]) => ids.map((i) => `read:${d}:${i}`)),
    ...Object.keys(m.saved).map((i) => `saved:${i}`),
    ...LISTS.flatMap((f) => m[f].map((w) => `${f}:${w}`)),
    ...(m.order.length ? ["order:"] : [])
  ];
}

/** 무엇이 바뀌었는지. 읽음은 늘어난 것만 (90일이 지나 지워진 건 서버에서 안 지워요) */
export function diff(a: Mine, b: Mine): Key[] {
  const was = new Set(keysOf(a)), now = new Set(keysOf(b));
  const out = [...now].filter((k) => !was.has(k) && k !== "order:");
  out.push(...[...was].filter((k) => !now.has(k) && k !== "order:" && !k.startsWith("read:")));
  if (a.order.join() !== b.order.join()) out.push("order:");
  return out;
}

/** 바뀐 것들을 문서별로 묶어요. 값은 올리는 순간 이 기기에 있는 그대로 */
export function writesOf(keys: Key[], m: Mine): Write[] {
  const by = new Map<string, Write>();
  const at = (id: string) => { let w = by.get(id); if (!w) by.set(id, (w = { id })); return w; };
  const put = (w: Write, how: "add" | "del", field: string, v: string[]) => { const o = (w[how] ??= {}); o[field] = [...(o[field] || []), ...v]; };
  for (const k of keys) {
    const i = k.indexOf(":"), kind = k.slice(0, i), rest = k.slice(i + 1);
    if (kind === "read") put(at(`read-${rest.slice(0, 10)}`), "add", "ids", [rest.slice(11)]);
    else if (kind === "saved") at(`saved-${rest}`).set = m.saved[rest] ? { json: JSON.stringify(m.saved[rest]), gone: false } : { json: "", gone: true };
    else if (kind === "order") at("marks").set = { order: m.order };
    else if (kind === "known" || kind === "hide") {
      const on = m[kind].includes(rest);
      // 뺄 때는 옛 이름으로 올라가 있던 것도 같이 빼요
      const old = kind === "known" && !on ? Object.keys(RENAMED).filter((n) => nowName(n) === rest) : [];
      put(at("marks"), on ? "add" : "del", kind, [rest, ...old]);
    }
  }
  return [...by.values()];
}

/** 서버에서 온 문서를 이 기기 기록에 얹어요. 아직 못 올린 것(dirty)은 이 기기 것이 이겨요 */
export function merge(m: Mine, docs: RemoteDoc[], dirty: Dirty): Mine {
  let out = m;
  for (const { id, data } of docs) {
    if (id.startsWith("read-")) out = withRead(out, id.slice(5), words(data.ids));
    else if (id.startsWith("saved-")) {
      const n = id.slice(6);
      if (`saved:${n}` in dirty) continue;
      const saved = { ...out.saved };
      if (data.gone) delete saved[n];
      else {
        try {
          const s = JSON.parse(String(data.json)) as Saved | null;
          if (!s?.item?.title || !s.date) continue;
          saved[n] = s;
        } catch { continue; }
      }
      out = { ...out, saved };
    } else if (id === "marks") {
      const next = { ...out };
      for (const f of LISTS) {
        const theirs = words(data[f]).map((w): string => (f === "known" ? nowName(w) : w)).filter((w) => !(`${f}:${w}` in dirty));
        next[f] = [...new Set([...theirs, ...out[f].filter((w) => `${f}:${w}` in dirty)])];
      }
      if (Array.isArray(data.order) && !("order:" in dirty)) next.order = words(data.order);
      out = next;
    }
  }
  return JSON.stringify(out) === JSON.stringify(m) ? m : out;
}
