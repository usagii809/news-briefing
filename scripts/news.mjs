// 뉴스 파일(news/날짜.json) 읽기 · 검사 · 배포용 묶음 만들기
// vite.config.ts(빌드)와 scripts/check-news.mjs(올리기 전 검사)가 같이 써요. 설치 없이 돌게 Node 기본 기능만 써요
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { badFigs } from "./figs.mjs";
import { readMap } from "./maps.mjs";
import { findWord, nowName, termName, termWords } from "./terms.mjs";

export const CATS = ["AI", "클로드", "경제", "부동산", "철도", "정치·사회", "국제", "과학·기술", "생활·건강", "보안", "용어"];
/** 용어집 분야 (비트코인은 뉴스에선 경제 안에 있어요) */
export const FIELDS = [...CATS.filter((c) => c !== "용어"), "비트코인"];
export const KINDS = ["공식 발표", "언론 보도", "분석 자료", "활용법"];
const DAY = /^\d{4}-\d\d-\d\d$/;
const str = (v) => typeof v === "string" && v.trim() !== "";
const realDay = (s) => DAY.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

/** 한 기사의 달라진 내용(updates)에서 잘못된 점. 형식은 docs/updates.md */
function badUpdates(i, day) {
  if (i.updates === undefined) return [];
  if (i.cat === "용어") return ["updates는 뉴스에만 넣어요"];
  if (!Array.isArray(i.updates) || !i.updates.length) return ["updates는 달라진 내용의 목록이에요"];
  const body = String(i.body ?? ""), bad = [], seen = new Set();
  i.updates.forEach((u, n) => {
    const need = (ok, msg) => { if (!ok) bad.push(`달라진 내용 ${n + 1}: ${msg}`); };
    if (!u || typeof u !== "object" || Array.isArray(u)) { need(false, "모양이 { }가 아니에요"); return; }
    const odd = Object.keys(u).filter((k) => !["at", "date", "text", "source"].includes(k));
    need(!odd.length, `모르는 칸이에요: ${odd.join(", ")}`);
    need(str(u.text) && u.text.length <= 150 && !/[.\n]$/.test(u.text), "text는 150자까지, 마침표 없이 끝나는 글자예요");
    need(str(u.source), "source(출처)가 비었어요");
    need(realDay(String(u.date)) && u.date >= day, "date는 확인한 날이고, 기사 날짜보다 앞설 수 없어요");
    // 앞뒤가 빈칸이나 줄바꿈이어야 문장이 통째로예요. 두 번 나오면 어디에 *를 붙일지 몰라요
    const k = str(u.at) ? body.indexOf(u.at) : -1, edge = (c) => c === undefined || /\s/.test(c);
    need(k >= 0 && body.indexOf(u.at, k + 1) < 0 && edge(body[k - 1]) && edge(body[k + u.at.length]) && /^\S[^\n]*[.?!][’”'")]?$/.test(u.at), "at은 본문에 한 번만 나오는 문장을 그대로 옮겨 적어요");
    need(!seen.has(u.at), "같은 문장이 또 있어요. 문장마다 최신 것 하나만 남겨요");
    seen.add(u.at);
  });
  return bad;
}

/** 한 기사의 누리꾼 의견(voices)에서 잘못된 점. 형식은 docs/voices.md */
const VOICES = 4, VOICE_DAYS = 30;
function badVoices(i, day) {
  if (i.voices === undefined) return [];
  if (i.cat === "용어") return ["voices는 뉴스에만 넣어요"];
  if (!Array.isArray(i.voices) || i.voices.length > VOICES) return [`voices는 의견 ${VOICES}개까지의 목록이에요`];
  const bad = [], seen = new Set(), near = (d) => Math.abs(Date.parse(day) - Date.parse(d)) <= VOICE_DAYS * 86400000;
  i.voices.forEach((v, n) => {
    const need = (ok, msg) => { if (!ok) bad.push(`누리꾼 의견 ${n + 1}: ${msg}`); };
    if (!v || typeof v !== "object" || Array.isArray(v)) { need(false, "모양이 { }가 아니에요"); return; }
    const odd = Object.keys(v).filter((k) => !["date", "text", "where", "url"].includes(k));
    need(!odd.length, `모르는 칸이에요: ${odd.join(", ")}`);
    need(str(v.text) && v.text.length <= 200 && !/\n/.test(v.text), "text는 200자까지 한 문단이에요");
    need(str(v.where) && v.where.length <= 20, "where(커뮤니티 이름)는 20자까지예요");
    need(/^https:\/\/\S+$/.test(v.url), "url은 https로 시작해야 해요");
    need(realDay(String(v.date)) && near(v.date), `date는 의견이 올라온 날이고, 기사와 ${VOICE_DAYS}일 넘게 떨어지면 안 돼요`);
    need(!seen.has(v.text), "같은 의견이 또 있어요");
    seen.add(v.text);
  });
  return bad;
}

/** 잘못된 점 목록 (비어 있으면 올려도 돼요) */
export function validate(b, date) {
  const bad = [];
  if (!b || typeof b !== "object" || Array.isArray(b)) return ["파일 전체가 { } 모양이 아니에요"];
  if (!realDay(String(b.date))) bad.push(`date가 날짜가 아니에요: ${b.date}`);
  if (date && b.date !== date) bad.push(`파일 이름(${date})과 date(${b.date})가 달라요`);
  if (!str(b.headline)) bad.push("headline이 비었어요");
  if (!str(b.updatedAt) || Number.isNaN(Date.parse(b.updatedAt))) bad.push(`updatedAt이 시각이 아니에요: ${b.updatedAt}`);
  for (const k of Object.keys(b)) if (!["date", "headline", "updatedAt", "items"].includes(k)) bad.push(`모르는 칸이에요: ${k}`);
  if (!Array.isArray(b.items) || !b.items.length) return [...bad, "items가 비었어요"];
  const titles = new Set();
  b.items.forEach((i, n) => {
    const at = `${n + 1}번째 (${i?.title ?? "제목 없음"})`;
    if (!i || typeof i !== "object") { bad.push(`${at}: 모양이 이상해요`); return; }
    for (const k of ["title", "body"]) if (!str(i[k])) bad.push(`${at}: ${k}가 비었어요`);
    if (!CATS.includes(i.cat)) bad.push(`${at}: 모르는 분야예요: ${i.cat}`);
    if (titles.has(i.title)) bad.push(`${at}: 같은 제목이 또 있어요`);
    titles.add(i.title);
    if (i.url !== undefined && !/^https:\/\/\S+$/.test(i.url)) bad.push(`${at}: url은 https로 시작해야 해요`);
    if (i.published !== undefined && !realDay(String(i.published))) bad.push(`${at}: published가 날짜가 아니에요`);
    if (i.written !== undefined && !(i.cat !== "용어" && str(i.written) && !Number.isNaN(Date.parse(i.written)))) bad.push(`${at}: written은 뉴스에만, 시각으로 적어요`);
    if (i.kind !== undefined && !KINDS.includes(i.kind)) bad.push(`${at}: 모르는 kind예요: ${i.kind}`);
    if (i.tags !== undefined && !(Array.isArray(i.tags) && i.tags.every(str))) bad.push(`${at}: tags는 글자 목록이어야 해요`);
    if (i.aka !== undefined && !(Array.isArray(i.aka) && i.aka.every(str))) bad.push(`${at}: aka는 글자 목록이어야 해요`);
    if (i.terms !== undefined && !(Array.isArray(i.terms) && i.terms.every(str))) bad.push(`${at}: terms는 글자 목록이어야 해요`);
    if (i.prev !== undefined && !(i.cat !== "용어" && Array.isArray(i.prev) && i.prev.length && i.prev.every((p) => p && str(p.title) && realDay(String(p.date)) && p.date < b.date))) bad.push(`${at}: prev는 앞선 날짜 기사의 { date, title } 목록이에요`);
    if (i.fields !== undefined && !(Array.isArray(i.fields) && i.fields.length && i.fields.every((f) => FIELDS.includes(f)))) bad.push(`${at}: 모르는 용어집 분야예요: ${i.fields}`);
    if (i.hanja !== undefined && !(i.cat === "용어" && str(i.hanja) && /\p{Script=Han}/u.test(i.hanja))) bad.push(`${at}: hanja는 용어에만, 한자가 든 글자로 써요`);
    if (i.top !== undefined && !(Number.isInteger(i.top) && i.top > 0)) bad.push(`${at}: top은 1부터 시작하는 숫자예요`);
    bad.push(...badUpdates(i, b.date).map((m) => `${at}: ${m}`));
    bad.push(...badVoices(i, b.date).map((m) => `${at}: ${m}`));
    bad.push(...badFigs(i, readMap, b.date).map((m) => `${at}: ${m}`));
    for (const k of ["brief", "why", "source", "unverified", "bg", "say"]) if (i[k] !== undefined && !str(i[k])) bad.push(`${at}: ${k}는 글자여야 해요`);
  });
  if (!b.items.some((i) => i?.cat !== "용어")) bad.push("뉴스가 한 건도 없어요");
  return bad;
}

/**
 * 이미 올린 기사의 요약 시각을 지켜요. 나중에 고치며 updatedAt이 바뀌면 그대로 있던 기사에 처음 시각을 written으로 적어요
 * old = 이미 올라가 있는 그날 파일. 같은 기사 = 제목이나 주소가 같은 것. 바뀐 게 있으면 true
 */
export function keepWritten(b, old) {
  if (!old) return false;
  const was = (old.items || []).filter((i) => i.cat !== "용어");
  let changed = false;
  for (const i of b.items) {
    if (i.cat === "용어") continue;
    const o = was.find((x) => x.title === i.title) || (i.url && was.find((x) => x.url === i.url && !b.items.some((y) => y.title === x.title)));
    const first = o && (o.written || old.updatedAt);
    if (!first || (i.written || b.updatedAt) === first) continue;
    i.written = first; changed = true;
  }
  return changed;
}

/** 고친 브리핑을 원래 모양(들여쓰기 · 끝 줄바꿈)대로 저장해요. 옆에 다 쓴 뒤 이름을 바꿔서, 쓰다가 끊겨도 원래 파일이 남아요. raw = 고치기 전 글 */
export function saveNews(file, raw, b) {
  const tmp = `${file}.tmp`, indent = raw.match(/^\{\r?\n( +)/)?.[1].length;
  try {
    writeFileSync(tmp, JSON.stringify(b, null, indent) + (raw.endsWith("\n") ? "\n" : ""));
    renameSync(tmp, file);
  } catch (e) { rmSync(tmp, { force: true }); throw e; }
}

/** news 폴더의 브리핑 전부 (최신이 먼저). 하나라도 잘못되면 멈춰요 */
export function readNews(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort().reverse().map((f) => {
    const b = JSON.parse(readFileSync(join(dir, f), "utf8"));
    const bad = validate(b, f.slice(0, -5));
    if (bad.length) throw new Error(`news/${f}\n- ${bad.join("\n- ")}`);
    return b;
  });
}

const textOf = (i) => [i.title, i.brief, i.bg, i.body, i.why, i.unverified].filter(Boolean).join("\n");
/** 한 항목에서 글자가 맞는 용어 전부 { 이름: 앞뒤 글 목록 }. 뜻까지 맞는지는 사람이나 AI가 보고 골라요. all = termsOf 결과 */
export function foundTerms(i, all) {
  const s = i.cat === "용어" ? [i.body, i.why].filter(Boolean).join("\n") : textOf(i), self = i.cat === "용어" ? termName(i.title) : "";
  const keys = all.flatMap((t) => termWords(t).map((w) => [w, termName(t.title)])).sort((a, b) => b[0].length - a[0].length);
  const hits = [], out = new Map(), flat = (x) => x.replace(/\n+/g, " ");
  for (const [w, name] of keys) for (let k = findWord(s, w); k >= 0; k = findWord(s, w, k + 1)) if (!hits.some((h) => k < h.b && k + w.length > h.a)) hits.push({ a: k, b: k + w.length, name });
  for (const h of hits.sort((x, y) => x.a - y.a)) {
    if (h.name === self) continue;
    out.set(h.name, [...(out.get(h.name) || []), `${flat(s.slice(Math.max(0, h.a - 14), h.a))}[${s.slice(h.a, h.b)}]${flat(s.slice(h.b, h.b + 10))}`]);
  }
  return out;
}

/** 그날 terms의 잘못된 점: 안 적은 항목 · 용어집에 없거나 글에 안 나오는 이름 */
export function badLinks(b, all) {
  return b.items.flatMap((i, n) => {
    if (!i.terms) return [`${n}번 (${i.title}): terms가 없어요`];
    const found = foundTerms(i, all), odd = i.terms.filter((x) => !found.has(nowName(x)));
    return odd.length ? [`${n}번 (${i.title}): terms에 글에서 찾을 수 없는 용어가 있어요: ${odd.join(", ")}`] : [];
  });
}

const keyOf = (date, title) => `${date}|${title}`;
/** 그날 prev의 잘못된 점: 가리키는 기사가 없어요 (그 기사 제목을 고쳤으면 prev도 고쳐요) */
export function badPrev(b, all) {
  const has = new Set(all.flatMap((x) => x.items.filter((i) => i.cat !== "용어").map((i) => keyOf(x.date, i.title))));
  return b.items.flatMap((i, n) => (i.prev || []).filter((p) => !has.has(keyOf(p.date, p.title))).map((p) => `${n}번 (${i.title}): prev의 기사를 찾을 수 없어요: ${p.date} ${p.title}`));
}
/**
 * 기사마다 이어진 소식 { "날짜|제목": [{ date, title }] } (최신이 먼저, REL건까지)
 * 새 기사의 prev(같은 사건의 바로 앞 기사)만 적어두면, 이어진 기사를 한 묶음으로 모아서 예전 기사에도 후속이 떠요
 */
const REL = 3;
export function relOf(all) {
  const group = new Map(); // 기사 → 같은 사건 묶음 (한 묶음을 여러 기사가 같이 가리켜요)
  for (const b of all) for (const i of b.items) if (i.cat !== "용어") group.set(keyOf(b.date, i.title), [{ date: b.date, title: i.title }]);
  for (const b of all) for (const i of b.items) for (const p of i.prev || []) {
    const mine = group.get(keyOf(b.date, i.title)), other = group.get(keyOf(p.date, p.title));
    if (!mine || !other || mine === other) continue;
    mine.push(...other);
    for (const x of other) group.set(keyOf(x.date, x.title), mine);
  }
  const out = new Map();
  for (const [key, list] of group) if (list.length > 1) {
    out.set(key, list.filter((x) => keyOf(x.date, x.title) !== key).sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0)).slice(0, REL));
  }
  return out;
}
/** 앱이 받는 하루치: prev 대신 이어진 소식(rel)을 붙여요 */
const withRel = (b, rel) => ({ ...b, items: b.items.map(({ prev, ...i }) => { const r = i.cat !== "용어" && rel.get(keyOf(b.date, i.title)); return r ? { ...i, rel: r } : i; }) });

/** 뉴스에서 분야 이름: 분야 + 비트코인 소식이면 비트코인도 */
const fieldsIn = (i) => [i.cat, ...((i.tags || []).includes("비트코인") ? ["비트코인"] : [])];

/** 날짜에서 며칠 전 */
const ago = (date, n) => new Date(Date.parse(date) - n * 86400000).toISOString().slice(0, 10);

/** 용어 이름마다 그 용어가 나온 뉴스 전부 (최신이 먼저). 한 기사에 여러 번 나와도 한 번만 세요 */
function hitsOf(all) {
  const hits = new Map(all.flatMap((b) => b.items.filter((i) => i.cat === "용어").map((i) => [termName(i.title), []])));
  const latest = new Map();
  for (const b of all) for (const t of b.items) if (t.cat === "용어" && !latest.has(termName(t.title))) latest.set(termName(t.title), t);
  for (const b of all) for (const i of b.items) {
    if (i.cat === "용어") continue;
    const text = textOf(i);
    const names = i.terms ? i.terms.map(nowName) : [...latest].filter(([, t]) => termWords(t).some((w) => findWord(text, w) >= 0)).map(([name]) => name);
    for (const name of new Set(names)) hits.get(name)?.push({ i, date: b.date });
  }
  return hits;
}

/**
 * 용어집: 같은 이름은 최신 것 하나만. 나온 뉴스(최신 3건)와 분야, 정렬에 쓸 숫자를 붙여요
 * n: 나온 기사 수 / on: 최근 100일의 날짜별 기사 수 / since: 용어집에 처음 들어온 날
 * rise: 최근 7일과 그 앞 7일의 비중 차이. 날마다 기사 수가 달라서 개수 대신 비중으로 견줘요
 */
const SEEN = 3, DAYS = 100;
export function termsOf(all, hits = hitsOf(all)) {
  const out = new Map(), today = all[0]?.date;
  if (!today) return [];
  const week = ago(today, 7), before = ago(today, 14), oldest = ago(today, DAYS);
  const inWeek = (d) => d > week, inBefore = (d) => d > before && d <= week;
  const total = (when) => all.filter((b) => when(b.date)).reduce((s, b) => s + b.items.filter((i) => i.cat !== "용어").length, 0) || 1;
  const now = total(inWeek), was = total(inBefore);
  for (const b of all) for (const t of b.items) {
    if (t.cat !== "용어") continue;
    const name = termName(t.title), had = out.get(name);
    if (had) { had.since = b.date; continue; }
    const hit = hits.get(name), on = {};
    for (const { date } of hit) if (date > oldest) on[date] = (on[date] || 0) + 1;
    const share = (when, all) => hit.filter((x) => when(x.date)).length / all;
    const fields = t.fields || [...new Set(hit.flatMap((x) => fieldsIn(x.i)))];
    out.set(name, {
      ...t, date: b.date, ...(fields.length && { fields }), seen: hit.slice(0, SEEN).map((x) => ({ date: x.date, title: x.i.title })),
      n: hit.length, on, since: b.date, rise: Math.round((share(inWeek, now) - share(inBefore, was)) * 1e5) / 1e5
    });
  }
  return [...out.values()];
}

/** 설명이 필요 없는 영어 */
const PLAIN = new Set(["AI", "IT", "PC", "TV", "ID"]);
/** 그날 뉴스와 용어 설명에 나왔는데 용어집에 없는 영어 약자 (회사 · 제품 이름도 섞여 나와요) */
export function missingAbbr(b, all) {
  const words = new Set(all.flatMap((x) => x.items.filter((i) => i.cat === "용어").flatMap(termWords)));
  // 용어는 설명만 봐요 (이름의 괄호 안 영어는 이미 풀어 쓴 말이에요)
  const text = b.items.map((i) => (i.cat === "용어" ? [i.body, i.why].filter(Boolean).join("\n") : textOf(i))).join("\n");
  return [...new Set(text.match(/(?<![A-Za-z0-9.\-_/%])[A-Z][A-Z0-9]{1,}(?![A-Za-z0-9\-_/.]*[A-Za-z0-9])/g) || [])].filter((w) => !words.has(w) && !PLAIN.has(w));
}

/**
 * 가장 최근에 확인한 하루치 달라진 내용 { on, list: [{ date, title, notes }] }. 브리핑 화면에서 모아 보여줘요
 * 마지막 브리핑 전날보다 오래된 것은 빼요. 없으면 undefined
 */
export function changedOf(all) {
  const on = all.flatMap((b) => b.items.flatMap((i) => (i.updates || []).map((u) => u.date))).sort().pop();
  if (!on || on < ago(all[0].date, 1)) return undefined;
  const list = all.flatMap((b) => b.items.flatMap((i) => {
    const notes = (i.updates || []).filter((u) => u.date === on).map(({ text, source }) => ({ text, source }));
    return notes.length ? [{ date: b.date, title: i.title, notes }] : [];
  }));
  return { on, list };
}

const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 10);

/**
 * 앱이 받는 파일들 { 이름: 내용 }
 * - index.json: 날짜 목록과 최근 달라진 내용. 앱을 열 때마다 새로 받아서 작게 (제목 한 줄까지만)
 * - d/날짜.json: 하루치 / m/2026-12.json: 한 달치 (검색할 때 한 번에) / terms.json: 용어 전부 (본문 용어 줄긋기)
 * - t/번호.json: 그 용어가 나온 뉴스 전부. 눌렀을 때만 받아요 (3건까지는 terms.json에 있어서 안 만들어요)
 * v = 내용으로 만든 번호. 내용이 그대로면 주소도 그대로라 휴대폰에 저장해 둔 걸 다시 써요
 */
export function bundle(all) {
  const out = {}, rel = relOf(all), sent = all.map((b) => withRel(b, rel));
  const put = (name, value) => { const s = JSON.stringify(value); out[name] = s; return hash(s); };
  const days = sent.map((b) => ({ date: b.date, headline: b.headline, updatedAt: b.updatedAt, v: put(`d/${b.date}.json`, b) }));
  const months = [...new Set(all.map((b) => b.date.slice(0, 7)))].map((m) => ({ m, v: put(`m/${m}.json`, sent.filter((b) => b.date.startsWith(m))) }));
  const hits = hitsOf(all);
  const terms = put("terms.json", termsOf(all, hits).map((t) => {
    if (t.n <= SEEN) return t;
    const name = termName(t.title), file = `t/${hash(name)}.json`;
    return { ...t, all: `${file}?v=${put(file, hits.get(name).map((x) => ({ date: x.date, title: x.i.title })))}` };
  }));
  put("index.json", { days, months, terms, changed: changedOf(all) });
  return out;
}
