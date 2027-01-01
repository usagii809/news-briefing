// 지표 일정(market-events.json)과 한국 기준금리 표(market-bok.json)를 검사해요. 앞으로 한 달의 일정도 보여줘요
// 쓰는 법: node scripts/check-market.mjs
import { readFileSync } from "node:fs";
import { bokOf, checkBok, checkEvents, eventsFor } from "./market.mjs";

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10), book = read("market-events.json"), bad = checkEvents(book.events);
if (!/^\d{4}-\d\d-\d\d$/.test(book.checked || "") || book.checked > today) bad.push("checked에 마지막으로 확인한 날을 적어주세요");
const table = read("market-bok.json");
bad.push(...checkBok(table, today));
if (bad.length) { console.log(bad.join("\n")); process.exit(1); }
const bok = bokOf(table).bok, soon = eventsFor(book.events, today);
for (const e of soon.slice(0, 20)) console.log(`${e.date} ${e.time || "시각 없음"} ${e.sure ? "확정" : "예상"} ${e.name}`);
console.log(`일정 ${book.events.length}건 (앞으로 반년 ${soon.length}건), 기준금리 ${bok[bok.length - 1][1]}% · 확인한 날 ${book.checked}`);
