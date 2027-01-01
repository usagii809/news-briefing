// 브리핑 계산: 날짜 말로 바꾸기 · 기사 번호 · 분야 순서 · 숨긴 주제 · 용어. 화면 없이 테스트할 수 있게 여기 모아요
import { findWord, nowName, termName, termWords } from "../../scripts/terms.mjs";
import { parasOf } from "../../scripts/figs.mjs";
import type { Briefing, Fig, Item, Term, TermData, Update } from "./types";

export { termName };

export const ORDER = ["AI", "클로드", "경제", "부동산", "철도", "정치·사회", "국제", "과학·기술", "생활·건강", "일반", "보안"];
/** 설정에서 옮길 수 있는 분야. "일반"은 정한 분야에 안 맞는 뉴스 자리라 빼요 */
export const MOVABLE = ORDER.filter((c) => c !== "일반");
/** 옮긴 순서(mine)를 전체 순서로. 안 옮겼으면 처음 순서, 나중에 생긴 분야는 처음 순서의 바로 앞 분야 뒤에 끼워요 */
export function orderOf(mine: string[]): string[] {
  const out = MOVABLE.filter((c) => mine.includes(c)).sort((x, y) => mine.indexOf(x) - mine.indexOf(y));
  if (!out.length) return ORDER;
  MOVABLE.forEach((c, k) => { if (!out.includes(c)) out.splice(k ? out.indexOf(MOVABLE[k - 1]) + 1 : 0, 0, c); });
  return [...out, "일반"];
}
/** k번째를 to번째로 */
export const moved = (list: string[], k: number, to: number) => { const out = [...list]; out.splice(to, 0, ...out.splice(k, 1)); return out; };
const HEAD: Record<string, string> = { AI: "AI 소식", 일반: "일반 뉴스", 보안: "보안 소식" };
export const headOf = (cat: string) => HEAD[cat] || cat;

export const WD = "일월화수목금토";
export const DAY = /^\d{4}-\d\d-\d\d$/;
export const p2 = (n: number) => String(n).padStart(2, "0");
export const dayOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const label = (s: string, year = false) => {
  const d = parse(s);
  return `${year ? d.getFullYear() + "년 " : ""}${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일`;
};
/** 시각을 "1월 1일 08:08"로. 시각이 아니면 빈 글 */
export const clock = (iso = "") => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}월 ${d.getDate()}일 ${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
/** 의견이 올라온 날. 기사보다 일주일 넘게 앞서면 며칠 전 것인지도 적어요 */
export const voiceDay = (day: string, date: string) => {
  const gap = Math.round((Date.parse(day) - Date.parse(date)) / 86400000);
  return label(date).replace(/ \S+요일$/, "") + (gap >= 7 ? ` (기사 ${gap}일 전)` : "");
};

/** 기사 번호 (날짜 + 제목). 읽음 · 스크랩을 이 번호로 적어서, 계산을 바꾸면 예전 기록이 안 맞아요 */
export const kid = (date: string, i: { title: string }) => {
  let h = 2166136261;
  for (const c of `${date}|${i.title}`) { h ^= c.codePointAt(0)!; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
};

export const news = (b?: Briefing) => (b?.items || []).filter((i) => i.cat !== "용어");
export const terms = (b?: Briefing) => (b?.items || []).filter((i) => i.cat === "용어");
export const hidden = (i: Item, words: string[]) => {
  const s = [i.title, ...(i.tags || [])].join(" ").toLowerCase();
  return words.some((w) => s.includes(w.toLowerCase()));
};
/** 검색어를 낱말로. 끝에 홀로 남은 자음 · 모음은 아직 치는 중인 글자라 빼요 ("금ㄹ" → "금") */
export const wordsOf = (q: string) => q.normalize("NFC").toLowerCase().split(/\s+/).map((w) => w.replace(/[ㄱ-ㅣ]+$/, "")).filter(Boolean);
/** 낱말이 모두 들어 있는지 (순서와 붙어 있는지는 안 봐요) */
export const has = (text: string, words: string[]) => words.every((w) => text.includes(w));
/** 검색할 때 보는 글 */
export const newsText = (i: Item) => [i.title, i.brief, i.body, i.why, i.source, ...(i.updates || []).map((u) => u.text)].join(" ").toLowerCase();
export const termText = (t: Item) => [t.title, t.body, t.say, t.hanja, ...(t.aka || [])].join(" ").toLowerCase();
export const briefOf = (i: Item) => i.brief || (i.body.match(/^.*?[.](?=\s|$)/) || [i.body])[0];

/**
 * 본문을 그림이나 달라진 내용이 들어갈 자리에서만 나눠요 (둘 다 그 문단 바로 밑, 달라진 내용이 먼저).
 * text: *가 붙는 자리에서 자른 글. 조각 사이마다 notes가 하나씩 차례대로 붙어요
 */
export function partsOf(i: Item): { text: string[]; notes: Update[]; figs: Fig[] }[] {
  const out: { text: string[]; notes: Update[]; figs: Fig[] }[] = [], paras = parasOf(i.body);
  let from = 0;
  paras.forEach((p, k) => {
    const last = k === paras.length - 1, figs = (i.figs || []).filter((f) => f.after === k + 1 || (last && f.after > k + 1));
    const notes = (i.updates || []).filter((u) => p.includes(u.at)).sort((a, b) => p.indexOf(a.at) - p.indexOf(b.at));
    if (!figs.length && !notes.length && !last) return;
    const s = paras.slice(from, k + 1).join("\n\n"), text: string[] = [];
    let cut = 0;
    for (const u of notes) { const end = s.length - p.length + p.indexOf(u.at) + u.at.length; text.push(s.slice(cut, end)); cut = end; }
    out.push({ text: [...text, s.slice(cut)], notes, figs });
    from = k + 1;
  });
  return out;
}

/**
 * 글을 소제목과 그 아래 글로 나눠요. 소제목: 문단 첫 줄이 스무 자 안쪽이고 마침표 없이 바로 줄이 바뀐 것.
 * first가 아니면 문장 중간(* 뒤)에서 이어지는 글이라 맨 앞은 소제목으로 안 봐요
 */
export function headsOf(s: string, first = true): { head?: string; text: string }[] {
  const out: { head?: string; text: string }[] = [];
  let p = 0, head: string | undefined;
  for (const m of s.matchAll(/(^|\n{2,})([^\n]{0,19}[^\n.])\n(?=[^\n])/g)) {
    if (!m.index && !m[1] && !first) continue;
    if (head || m.index > p) out.push({ head, text: s.slice(p, m.index) });
    head = m[2];
    p = m.index + m[0].length;
  }
  out.push({ head, text: s.slice(p) });
  return out;
}

/** 순서에 없는 분야는 "일반" 바로 뒤 */
const byOrder = (order: string[]) => {
  const at = (c: string) => (order.includes(c) ? order.indexOf(c) : order.indexOf("일반") + 0.5);
  return (x: string, y: string) => at(x) - at(y);
};
/** 그날 있는 분야, 정한 순서대로 */
export const catsOf = (b?: Briefing, mine: string[] = []) => [...new Set(news(b).map((i) => i.cat))].sort(byOrder(orderOf(mine)));

/** 꼭 볼 소식: 번호가 있는 것. 하나도 없으면 분야마다 맨 앞 하나씩 다섯까지 */
export function topOf(items: Item[], cats: string[]) {
  const top = items.filter((i) => i.top).sort((a, z) => a.top! - z.top!);
  return top.length ? top : cats.map((c) => items.find((i) => i.cat === c)).filter((i): i is Item => !!i).slice(0, 5);
}

/** 브리핑 화면에 나오는 순서: 꼭 볼 소식 → 분야별 (꼭 볼 소식은 한 번만) */
export function inOrder(items: Item[], cats: string[]) {
  const top = topOf(items, cats);
  return [...top, ...cats.flatMap((c) => items.filter((i) => i.cat === c && !top.includes(i)))];
}

/** 눌렀을 때 보이는 용어 이름: 괄호 안에 한자를 맨 앞에. 기사 번호와 용어 찾기는 원래 title을 써요 */
export const fullTitle = (t: Item) => {
  if (!t.hanja) return t.title;
  const k = t.title.indexOf("(");
  return k < 0 ? `${t.title}(${t.hanja})` : `${t.title.slice(0, k + 1)}${t.hanja}, ${t.title.slice(k + 1)}`;
};

/** 용어집: 같은 이름은 최신 것 하나만 (list는 최신이 먼저) */
export function glossary(list: TermData[]): Term[] {
  const m = new Map<string, Term>();
  for (const t of list) {
    const name = termName(t.title);
    if (!m.has(name)) m.set(name, { ...t, name });
  }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
}

/** 용어가 하나라도 있는 분야, 브리핑과 같은 순서로. 새 분야가 생기면 저절로 들어가요. 비트코인은 뉴스에선 경제 안에 있지만 여기선 경제 다음에 따로 봐요 */
export const fieldsOf = (list: Term[], mine: string[] = []) =>
  [...new Set(list.flatMap((t) => t.fields || []))].sort(byOrder(orderOf(mine).flatMap((c) => (c === "경제" ? [c, "비트코인"] : [c]))));

/** 용어집 정렬. 맨 앞이 처음 보이는 순서 */
export const SORTS = [["many", "많은 순"], ["few", "적은 순"], ["recent", "최근 등장순"], ["new", "최근 추가순"], ["rise", "급상승순"], ["abc", "가나다순"]] as const;
export type Sort = (typeof SORTS)[number][0];
export const sortOf = (s: unknown): Sort => SORTS.find(([k]) => k === s)?.[0] || "many";

/** 최근 며칠 동안 나온 기사 수 (마지막 브리핑 날부터 세요). span이 0이면 전체 */
export function countIn(t: TermData, span: number, today: string): number {
  if (!span) return t.n || 0;
  const d = parse(today);
  d.setDate(d.getDate() - span);
  const from = dayOf(d);
  return Object.entries(t.on || {}).reduce((s, [date, n]) => (date > from ? s + n : s), 0);
}

/** 정렬: 같으면 가나다순. 기사에 안 나온 용어(설명에만 나온 말)는 나온 횟수로 볼 때 늘 뒤로 */
export function sortTerms(list: Term[], sort: Sort, count: (t: Term) => number): Term[] {
  const abc = (a: Term, b: Term) => a.name.localeCompare(b.name, "ko");
  const late = (a = "", b = "") => (a < b ? 1 : a > b ? -1 : 0);
  const by: Record<Sort, (a: Term, b: Term) => number> = {
    many: (a, b) => count(b) - count(a),
    few: (a, b) => (count(a) || Infinity) === (count(b) || Infinity) ? 0 : (count(a) || Infinity) - (count(b) || Infinity),
    recent: (a, b) => late(a.seen?.[0]?.date, b.seen?.[0]?.date),
    new: (a, b) => late(a.since, b.since),
    rise: (a, b) => (b.rise || 0) - (a.rise || 0),
    abc
  };
  return [...list].sort((a, b) => by[sort](a, b) || abc(a, b));
}

export type Key = [word: string, term: Term];
/** 본문에서 찾을 말. 긴 말이 먼저 */
export const termKeys = (list: Term[]): Key[] =>
  list.flatMap((t) => (termWords(t) as string[]).map((w): Key => [w, t])).sort((a, b) => b[0].length - a[0].length);

/** 뜻 창에서 눌러 온 길에 용어를 더해요. 이미 지나온 용어면 그 자리로 돌아가요 */
export const trailTo = (trail: Term[], t: Term): Term[] => {
  const k = trail.findIndex((x) => x.name === t.name);
  return k < 0 ? [...trail, t] : trail.slice(0, k + 1);
};

export type Bit = string | { text: string; term: Term };
/**
 * 글을 글자와 용어로 나눠요. 용어마다 처음 나온 곳 하나만.
 * only(그 글의 terms)가 있으면 거기 적힌 용어만 그어요: 글자만 같고 뜻이 다른 말("한 발의")을 거르려고요.
 * used를 이어서 넘기면 요약 · 본문 · 눈여겨볼 점을 통틀어 한 번만 그어요. 아는 용어(known)는 안 그어요
 */
export function linkTerms(s: string, keys: Key[], used = new Set<string>(), known: string[] = [], only?: string[]): Bit[] {
  const hits: { a: number; b: number; t: Term }[] = [];
  for (const [w, t] of keys) {
    // 긴 용어 안에 든 짧은 용어는 건너뛰고 그다음 자리를 찾아요 ("배당락" 안의 "배당")
    for (let k = findWord(s, w); k >= 0; k = findWord(s, w, k + 1)) if (!hits.some((h) => k < h.b && k + w.length > h.a)) hits.push({ a: k, b: k + w.length, t });
  }
  hits.sort((x, y) => x.a - y.a);
  const out: Bit[] = [];
  const ok = only && new Set<string>(only.map(nowName));
  let p = 0;
  for (const h of hits) {
    if ((ok && !ok.has(h.t.name)) || used.has(h.t.name) || known.includes(h.t.name)) continue;
    used.add(h.t.name);
    out.push(s.slice(p, h.a), { text: s.slice(h.a, h.b), term: h.t });
    p = h.b;
  }
  out.push(s.slice(p));
  return out;
}
