// 누리꾼 의견: 올린 기사의 voices만 고쳐요. 본문과 다른 칸은 건드리지 않아요 (형식은 docs/voices.md)
// 그날 기사 보기: node scripts/add-voices.mjs 2027-01-01   ("번호 제목 [상태]"로 나와요)
// 넣기: node scripts/add-voices.mjs 2027-01-01 의견.json   ({ "번호": [의견 목록] }. 적은 번호만 통째로 바꾸고, 빈 목록은 "쓸 만한 의견 없음")
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { saveNews, validate } from "./news.mjs";

const [day, from] = process.argv.slice(2), today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
try {
  if (!/^\d{4}-\d\d-\d\d$/.test(day || "")) throw new Error("이렇게 써요: 날짜 [의견.json]");
  const file = fileURLToPath(new URL(join("../news", `${day}.json`), import.meta.url)), raw = readFileSync(file, "utf8"), b = JSON.parse(raw);
  if (from) {
    const put = JSON.parse(readFileSync(from, "utf8"));
    if (!put || typeof put !== "object" || Array.isArray(put) || !Object.keys(put).length) throw new Error("의견 파일은 { \"번호\": [의견 목록] } 모양이에요");
    for (const [n, list] of Object.entries(put)) {
      const i = /^\d+$/.test(n) ? b.items[n] : undefined;
      if (!i || i.cat === "용어") throw new Error(`없는 기사예요: ${n}`);
      if (Array.isArray(list) && !list.length && i.voices?.length) throw new Error(`${n}번(${i.title})에 있던 의견이 모두 사라져요`);
      if (Array.isArray(list) && list.some((v) => v?.date > today)) throw new Error(`${n}번(${i.title}): 아직 오지 않은 날짜예요`);
      i.voices = list;
    }
    const bad = validate(b, day);
    if (bad.length) throw new Error(`저장하지 않았어요\n- ${bad.join("\n- ")}`);
    saveNews(file, raw, b);
  }
  b.items.forEach((i, n) => {
    if (i.cat === "용어") return;
    console.log(`${n} ${i.title} [${!i.voices ? "안 찾아봄" : i.voices.length ? `의견 ${i.voices.length}개` : "없음"}]`);
    for (const v of i.voices || []) console.log(`  - ${v.date} ${v.where}: ${v.text}`);
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
