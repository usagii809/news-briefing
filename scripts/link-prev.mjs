// 이어진 소식: 새 기사마다 같은 사건을 다룬 예전 기사를 찾아 prev에 적어요. 앱이 이걸로 양쪽 기사를 이어줘요
// 후보 보기: node scripts/link-prev.mjs 2026-12-28   (번호. 새 기사 아래에 후보가 "날짜#번호 제목"으로 나와요)
// 잇기: node scripts/link-prev.mjs 2026-12-28 3:2026-12-26#19   빼기: 3:-   (여러 개를 한 번에 적어도 돼요)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { readNews } from "./news.mjs";

const dir = fileURLToPath(new URL("../news", import.meta.url)), [day, ...fix] = process.argv.slice(2);
const MAX = 6;
/** 견줄 말: 주제 + 제목과 요약의 낱말 (조사가 붙어도 맞게 앞 글자만) */
const wordsOf = (i) => new Set([...(i.tags || []).map((t) => `#${t}`), ...(`${i.title} ${i.brief || ""}`.match(/[가-힣]{2,}|[A-Za-z][A-Za-z0-9-]+/g) || []).map((w) => (/[가-힣]/.test(w) ? w.slice(0, 3) : w.toLowerCase()))]);
try {
  const file = join(dir, `${day}.json`), raw = readFileSync(file, "utf8"), b = JSON.parse(raw);
  const all = readNews(dir), past = all.filter((x) => x.date < day);
  if (fix.length) {
    for (const f of fix) {
      const [, n, cut, date, k] = f.match(/^(\d+):(?:(-)|(\d{4}-\d\d-\d\d)#(\d+))$/) || [], i = b.items[n];
      if (!i || i.cat === "용어") throw new Error(`알 수 없는 고치기예요: ${f}`);
      if (cut) { delete i.prev; continue; }
      const to = past.find((x) => x.date === date)?.items[k];
      if (!to || to.cat === "용어") throw new Error(`앞선 날짜에 없는 기사예요: ${f}`);
      if (!i.prev?.some((p) => p.date === date && p.title === to.title)) i.prev = [...(i.prev || []), { date, title: to.title }];
    }
    const indent = raw.match(/^\{\r?\n( +)/)?.[1].length;
    writeFileSync(file, JSON.stringify(b, null, indent) + (raw.endsWith("\n") ? "\n" : ""));
  } else {
    const old = past.flatMap((x) => x.items.flatMap((i, k) => (i.cat === "용어" ? [] : [{ at: `${x.date}#${k}`, i, w: wordsOf(i) }])));
    // 드문 말이 겹칠수록 높게: "코스피"처럼 늘 나오는 말보다 회사 · 사건 이름이 앞에 와요
    const df = new Map();
    for (const o of old) for (const w of o.w) df.set(w, (df.get(w) || 0) + 1);
    b.items.forEach((i, n) => {
      if (i.cat === "용어") return;
      const mine = wordsOf(i), score = (o) => [...mine].reduce((s, w) => s + (o.w.has(w) ? Math.log(old.length / df.get(w)) : 0), 0);
      const top = old.map((o) => ({ o, s: score(o) })).filter((x) => x.s >= 7).sort((x, y) => y.s - x.s).slice(0, MAX);
      if (top.length) console.log([`${n}. ${i.title}`, ...top.map(({ o }) => `  ${o.at} ${o.i.title}`)].join("\n"));
    });
  }
  const linked = b.items.flatMap((i, n) => (i.prev ? [`${n}. ${i.title} <- ${i.prev.map((p) => `${p.date} ${p.title}`).join(" / ")}`] : []));
  console.log(`${day}: 이은 기사 ${linked.length}건${linked.length ? `\n${linked.join("\n")}` : ""}`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
