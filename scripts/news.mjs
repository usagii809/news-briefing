// 뉴스 파일(news/날짜.json) 읽기 · 검사 · 배포용 묶음 만들기
// vite.config.ts(빌드)와 scripts/check-news.mjs(올리기 전 검사)가 같이 써요. 설치 없이 돌게 Node 기본 기능만 써요
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const CATS = ["AI", "경제", "정치·사회", "국제", "과학·기술", "생활·건강", "보안", "용어"];
export const KINDS = ["공식 발표", "언론 보도", "분석 자료"];
const DAY = /^\d{4}-\d\d-\d\d$/;
const str = (v) => typeof v === "string" && v.trim() !== "";
const realDay = (s) => DAY.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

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
    if (i.kind !== undefined && !KINDS.includes(i.kind)) bad.push(`${at}: 모르는 kind예요: ${i.kind}`);
    if (i.tags !== undefined && !(Array.isArray(i.tags) && i.tags.every(str))) bad.push(`${at}: tags는 글자 목록이어야 해요`);
    if (i.top !== undefined && !(Number.isInteger(i.top) && i.top > 0)) bad.push(`${at}: top은 1부터 시작하는 숫자예요`);
    for (const k of ["brief", "why", "source", "unverified"]) if (i[k] !== undefined && !str(i[k])) bad.push(`${at}: ${k}는 글자여야 해요`);
  });
  if (!b.items.some((i) => i?.cat !== "용어")) bad.push("뉴스가 한 건도 없어요");
  return bad;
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

const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 10);

/**
 * 앱이 받는 파일들 { 이름: 내용 }
 * - index.json: 날짜 목록. 앱을 열 때마다 새로 받아서 작게 (제목 한 줄까지만)
 * - d/날짜.json: 하루치 / m/2026-12.json: 한 달치 (검색할 때 한 번에) / terms.json: 용어 전부 (본문 용어 줄긋기)
 * v = 내용으로 만든 번호. 내용이 그대로면 주소도 그대로라 휴대폰에 저장해 둔 걸 다시 써요
 */
export function bundle(all) {
  const out = {};
  const put = (name, value) => { const s = JSON.stringify(value); out[name] = s; return hash(s); };
  const days = all.map((b) => ({ date: b.date, headline: b.headline, updatedAt: b.updatedAt, v: put(`d/${b.date}.json`, b) }));
  const months = [...new Set(all.map((b) => b.date.slice(0, 7)))].map((m) => ({ m, v: put(`m/${m}.json`, all.filter((b) => b.date.startsWith(m))) }));
  const terms = put("terms.json", all.flatMap((b) => b.items.filter((i) => i.cat === "용어").map((i) => ({ ...i, date: b.date }))));
  put("index.json", { days, months, terms });
  return out;
}
