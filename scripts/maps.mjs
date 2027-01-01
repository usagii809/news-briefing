// 바탕 지도 파일 읽기. 이름 찾아보기: node scripts/maps.mjs            → 지도 목록
//                                 node scripts/maps.mjs 수도권        → 그 지도의 지역 · 묶음 · 장소 이름
//                                 node scripts/maps.mjs 중동 반다르    → 이름에 그 글자가 든 것과 위도 · 경도
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { MAPS, areasOf } from "./map-lib.mjs";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "maps"), seen = new Map();
export function readMap(name) {
  if (!Object.hasOwn(MAPS, name)) return null;
  if (!seen.has(name)) seen.set(name, JSON.parse(readFileSync(join(dir, `${MAPS[name]}.json`), "utf8")));
  return seen.get(name);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name, word] = process.argv.slice(2), m = name && readMap(name);
  if (!name) for (const n of Object.keys(MAPS)) { const v = readMap(n); console.log(`${n}: 지역 ${v.areas.length} (${v.areas.slice(0, 4).map((a) => a.n).join(", ")} …), 장소 ${Object.keys(v.places).length}`); }
  else if (!m) { console.log(`없는 지도예요. 있는 것: ${Object.keys(MAPS).join(", ")}`); process.exit(1); }
  else if (word) {
    const hit = [...m.areas.map((a) => a.n), ...Object.keys(m.groups || {})].filter((n) => n.includes(word)), at = Object.entries(m.places).filter(([n]) => n.includes(word));
    console.log(`지역: ${hit.map((n) => { const g = areasOf(m, n); return g.length > 1 ? `${n}(${g.length}곳)` : n; }).join(", ") || "없음"}\n장소: ${at.map(([n, p]) => `${n} [${p}]`).join(", ") || "없음"}`);
  } else console.log(`지역: ${m.areas.map((a) => a.n).join(", ")}\n\n묶음: ${Object.keys(m.groups || {}).join(", ") || "없음"}\n\n장소: ${Object.keys(m.places).join(", ")}`);
}
