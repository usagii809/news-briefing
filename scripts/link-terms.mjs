// 기사와 용어 설명마다 밑줄을 그을 용어(terms)를 적고, 문맥을 눈으로 확인하게 앞뒤 글을 보여줘요
// 채우고 보기: node scripts/link-terms.mjs 2026-12-28
// 고치기: node scripts/link-terms.mjs 2026-12-28 12:-발의 40:+침해   (번호는 보여준 것 그대로, -는 빼기 · +는 넣기)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { foundTerms, readNews, termsOf } from "./news.mjs";

const dir = fileURLToPath(new URL("../news", import.meta.url)), [day, ...fix] = process.argv.slice(2);
try {
  const file = join(dir, `${day}.json`), raw = readFileSync(file, "utf8"), b = JSON.parse(raw), all = termsOf(readNews(dir));
  const found = b.items.map((i) => foundTerms(i, all));
  let filled = 0;
  b.items.forEach((i, n) => { if (!i.terms) { i.terms = [...found[n].keys()]; filled++; } });
  for (const f of fix) {
    const [, n, sign, name] = f.match(/^(\d+):([+-])(.+)$/) || [], i = b.items[n];
    if (!i) throw new Error(`알 수 없는 고치기예요: ${f}`);
    if (sign === "-" ? !i.terms.includes(name) : !found[n].has(name)) throw new Error(`${n}번(${i.title})에 없는 용어예요: ${name}`);
    i.terms = sign === "-" ? i.terms.filter((x) => x !== name) : [...new Set([...i.terms, name])];
  }
  const indent = raw.match(/^\{\r?\n( +)/)?.[1].length;
  if (filled || fix.length) writeFileSync(file, JSON.stringify(b, null, indent) + (raw.endsWith("\n") ? "\n" : ""));
  if (!fix.length) b.items.forEach((i, n) => {
    if (found[n].size) console.log(`${n}. ${i.title}`);
    for (const [name, spots] of found[n]) console.log(`  ${i.terms.includes(name) ? "" : "(안 그음) "}${name}: ${spots.join(" / ")}`);
  });
  console.log(`${day}: 새로 채운 항목 ${filled}개, 그을 용어 ${b.items.reduce((s, i) => s + i.terms.length, 0)}개, 안 그은 말 ${b.items.reduce((s, i, n) => s + [...found[n].keys()].filter((x) => !i.terms.includes(x)).length, 0)}개`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
