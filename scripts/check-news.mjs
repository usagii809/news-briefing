// 뉴스 파일 검사: node scripts/check-news.mjs (전부) · node scripts/check-news.mjs 2026-12-26 (하루)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { readNews, validate } from "./news.mjs";

const dir = fileURLToPath(new URL("../news", import.meta.url));
const day = process.argv[2];
try {
  if (day) {
    const b = JSON.parse(readFileSync(join(dir, `${day}.json`), "utf8"));
    const bad = validate(b, day);
    if (bad.length) throw new Error(`news/${day}.json\n- ${bad.join("\n- ")}`);
    console.log(`괜찮아요: ${day}, ${b.items.filter((i) => i.cat !== "용어").length}건`);
  } else console.log(`괜찮아요: ${readNews(dir).length}일치`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
