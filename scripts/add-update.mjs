// 나중에 달라진 내용: 지난 기사의 updates만 고쳐요. 본문과 다른 칸은 건드리지 않아요 (형식은 docs/updates.md)
// 오늘과 지난 7일 기사 보기: node scripts/add-update.mjs   ("날짜#번호 제목"으로 나와요)
// 본문 보기: node scripts/add-update.mjs 2026-12-26#23
// 넣기: node scripts/add-update.mjs 2026-12-26#23 '본문의 문장 그대로' '달라진 내용' '출처'   (같은 문장이면 바꿔요. 확인한 날은 오늘)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { readNews, validate } from "./news.mjs";

const dir = fileURLToPath(new URL("../news", import.meta.url)), [at, ...rest] = process.argv.slice(2);
const DAYS = 7, seoul = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10), today = seoul(Date.now());
const show = (u) => `  * ${u.date} 확인: ${u.text} (${u.source}) <- ${u.at}`;
try {
  if (!at) {
    const from = seoul(Date.now() - DAYS * 86400000);
    for (const b of readNews(dir)) if (b.date >= from && b.date <= today) b.items.forEach((i, n) => {
      if (i.cat !== "용어") console.log([`${b.date}#${n} ${i.title}${i.unverified ? " (확인되지 않은 점 있음)" : ""}`, ...(i.updates || []).map(show)].join("\n"));
    });
  } else {
    const [, day, n] = at.match(/^(\d{4}-\d\d-\d\d)#(\d+)$/) || [];
    if (!day || ![0, 3].includes(rest.length)) throw new Error("이렇게 써요: 날짜#번호 '본문의 문장 그대로' '달라진 내용' '출처'");
    const file = join(dir, `${day}.json`), raw = readFileSync(file, "utf8"), b = JSON.parse(raw), i = b.items[n];
    if (!i || i.cat === "용어") throw new Error(`없는 기사예요: ${at}`);
    if (rest.length) {
      const [s, text, source] = rest, u = { at: s, date: today, text, source }, list = i.updates || [];
      i.updates = list.some((x) => x.at === s) ? list.map((x) => (x.at === s ? u : x)) : [...list, u];
      const bad = validate(b, day);
      if (bad.length) throw new Error(`저장하지 않았어요\n- ${bad.join("\n- ")}`);
      const indent = raw.match(/^\{\r?\n( +)/)?.[1].length;
      writeFileSync(file, JSON.stringify(b, null, indent) + (raw.endsWith("\n") ? "\n" : ""));
    } else console.log([i.body, ...(i.unverified ? [`확인되지 않은 점: ${i.unverified}`] : []), `출처: ${i.source || "없음"} ${i.url || ""}`].join("\n\n"));
    console.log([`${at} ${i.title}`, ...(i.updates || []).map(show)].join("\n"));
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
