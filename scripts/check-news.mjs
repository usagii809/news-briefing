// 뉴스 파일 검사: node scripts/check-news.mjs (전부) · node scripts/check-news.mjs 2026-12-26 (하루)
// 용어집에 이미 있는 용어 보기: node scripts/check-news.mjs --terms
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { badLinks, badPrev, missingAbbr, readNews, termsOf, validate } from "./news.mjs";
import { termName, termWords } from "./terms.mjs";

const dir = fileURLToPath(new URL("../news", import.meta.url));
const day = process.argv[2];
const termsIn = (b) => b.items.filter((i) => i.cat === "용어");
try {
  if (day === "--terms") {
    console.log([...new Set(readNews(dir).flatMap(termsIn).map((t) => termWords(t).join("=")))].sort().join(", "));
  } else if (day) {
    const b = JSON.parse(readFileSync(join(dir, `${day}.json`), "utf8"));
    const bad = validate(b, day);
    if (bad.length) throw new Error(`news/${day}.json\n- ${bad.join("\n- ")}`);
    const all = readNews(dir), links = badLinks(b, termsOf(all));
    if (links.length) throw new Error(`news/${day}.json\n- ${links.join("\n- ")}\nnode scripts/link-terms.mjs ${day} 로 채우고 문맥을 확인해요`);
    const lost = badPrev(b, all);
    if (lost.length) throw new Error(`news/${day}.json\n- ${lost.join("\n- ")}`);
    console.log(`괜찮아요: ${day}, ${b.items.filter((i) => i.cat !== "용어").length}건`);
    // 아래는 알려주기만 해요 (배포를 막지 않아요). 커밋 메시지에 안 들어가게 따로 내보내요
    const old = new Set(all.filter((x) => x.date !== day).flatMap(termsIn).map((t) => termName(t.title)));
    const again = termsIn(b).map((t) => termName(t.title)).filter((n) => old.has(n)), miss = missingAbbr(b, all);
    const plain = termsIn(b).filter((t) => !t.hanja && /[가-힣]/.test(t.title)).map((t) => termName(t.title));
    const nofield = termsIn(b).filter((t) => !t.fields).map((t) => termName(t.title));
    console.error(`이어진 소식이 있는 기사: ${b.items.filter((i) => i.prev).length}건`);
    console.error(`그림이 있는 기사: ${b.items.filter((i) => i.figs).length}건 (${b.items.flatMap((i) => i.figs || []).map((f) => f.type).join(", ")})`);
    const upd = b.items.reduce((s, i) => s + (i.updates?.length || 0), 0);
    if (upd) console.error(`달라진 내용: ${upd}개`);
    const looked = b.items.filter((i) => i.voices);
    if (looked.length) console.error(`누리꾼 의견: ${looked.filter((i) => i.voices.length).length}건에 있음, ${looked.filter((i) => !i.voices.length).length}건은 없음`);
    if (again.length) console.error(`이미 용어집에 있어요: ${again.join(", ")}`);
    if (miss.length) console.error(`용어집에 없는 영어 약자: ${miss.join(", ")}`);
    if (nofield.length) console.error(`용어집 분야(fields)가 없는 용어: ${nofield.join(", ")}`);
    if (plain.length) console.error(`한자가 없는 용어 (한자어인지 확인): ${plain.join(", ")}`);
  } else console.log(`괜찮아요: ${readNews(dir).length}일치`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
