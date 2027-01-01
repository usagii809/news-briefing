// 나중에 고친 날에도 기사마다 처음 요약한 시각이 남게 해요 (publish-news.sh가 올리기 전에 불러요)
// 쓰기: node scripts/stamp-written.mjs 2027-01-01   (origin/main에 올라가 있는 그날 파일과 견줘요)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { keepWritten, saveNews } from "./news.mjs";

const day = process.argv[2] || "";
if (!/^\d{4}-\d\d-\d\d$/.test(day)) { console.error("이렇게 써요: 날짜"); process.exit(1); }
const root = fileURLToPath(new URL("..", import.meta.url)), file = `${root}news/${day}.json`;
let old;
try { old = JSON.parse(execFileSync("git", ["show", `origin/main:news/${day}.json`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] })); } catch { /* 처음 올리는 날 */ }
const raw = readFileSync(file, "utf8"), b = JSON.parse(raw);
if (keepWritten(b, old)) { saveNews(file, raw, b); console.log("먼저 올린 기사의 요약 시각을 남겼어요"); }
