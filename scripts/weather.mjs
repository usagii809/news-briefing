// 대기질(에어코리아) · 기상특보(기상청)를 받아 도시별로 추려요. .github/workflows/weather.yml이 한 시간에 두 번 돌려요
// 키가 있어야 받을 수 있어서 앱이 직접 못 받아요. 키는 GitHub 시크릿(DATA_GO_KR_KEY)에만 있고 여기 로그에도 안 적어요
// 쓰는 법: DATA_GO_KR_KEY=... node scripts/weather.mjs 지난파일.json 새파일.json
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** 도시 → 에어코리아 시도 이름(sido), 볼 측정소(앞이 먼저, 값이 없으면 다음), 그 측정소가 다 멈췄을 때만 볼 도로 옆 측정소(road), 특보에 적히는 이름(up: 시도, name: 그 안의 도시. 없으면 시도 전체) */
export const PLACES = {
  서울: { sido: ["서울"], at: ["중구", "종로구", "용산구"], road: ["청계천로", "종로", "한강대로"], up: ["서울", "서울특별시"] },
  인천: { sido: ["인천"], at: ["구월동", "주안", "숭의"], up: ["인천", "인천광역시"] },
  수원: { sido: ["경기"], at: ["인계동", "신풍동", "영통동"], up: ["경기도"], name: ["수원"] },
  춘천: { sido: ["강원"], at: ["중앙로", "퇴계동", "신사우동"], up: ["강원도", "강원특별자치도", "강원자치도"], name: ["춘천"] },
  강릉: { sido: ["강원"], at: ["옥천동", "초당동"], up: ["강원도", "강원특별자치도", "강원자치도"], name: ["강릉"] },
  청주: { sido: ["충북"], at: ["용담동", "사천동", "봉명동"], up: ["충청북도"], name: ["청주"] },
  세종: { sido: ["세종"], at: ["아름동", "한솔동", "조치원읍"], up: ["세종", "세종시", "세종특별자치시"] },
  대전: { sido: ["대전"], at: ["둔산동", "구성동", "문창동"], up: ["대전", "대전광역시"] },
  전주: { sido: ["전북"], at: ["노송동", "효자동", "삼천동"], up: ["전북자치도", "전북특별자치도", "전라북도"], name: ["전주"] },
  광주: { sido: ["전남광주", "광주"], at: ["농성동", "서석동", "유촌동"], up: ["전남광주통합시", "전남광주통합특별시", "광주", "광주광역시"], name: ["광주"] },
  대구: { sido: ["대구"], at: ["수창동", "신암동", "만촌동"], up: ["대구", "대구광역시"] },
  포항: { sido: ["경북"], at: ["대도동", "장량동", "장흥동"], up: ["경상북도"], name: ["포항"] },
  울산: { sido: ["울산"], at: ["신정동", "삼산동", "성남동"], up: ["울산", "울산광역시"] },
  부산: { sido: ["부산"], at: ["연산동", "전포동", "광복동"], up: ["부산", "부산광역시"] },
  창원: { sido: ["경남"], at: ["용지동", "명서동", "사파동"], up: ["경상남도"], name: ["창원"] },
  제주: { sido: ["제주"], at: ["이도동", "연동", "화북동"], up: ["제주도", "제주특별자치도"], name: ["제주시", "제주도북부"] }
};

// ---- 대기질 ----
const DAY = 24 * 3600_000;
/** "2026-12-27 24:00" → "2026-12-28T00:00" (에어코리아는 자정을 24시로 적어요) */
export function hourOf(s) {
  const m = /^(\d{4}-\d\d-\d\d) (\d\d):(\d\d)$/.exec(s || "");
  if (!m || m[2] > "24") return null;
  return m[2] === "24" ? `${new Date(Date.parse(`${m[1]}T00:00:00Z`) + DAY).toISOString().slice(0, 10)}T00:00` : `${m[1]}T${m[2]}:${m[3]}`;
}
const num = (s) => (/^\d+$/.test(s || "") ? Number(s) : null);
const stepOf = (v, cuts) => 1 + cuts.filter((c) => v > c).length;
/** 값과 등급(1 좋음 ~ 4 매우 나쁨). 등급은 에어코리아가 준 것, 비었으면 같은 기준으로 */
const valueOf = (v, grade, cuts) => (num(v) === null ? null : { v: num(v), g: /^[1-4]$/.test(grade || "") ? Number(grade) : stepOf(num(v), cuts) });

/** 도시마다 측정소 한 곳의 값을 그대로 (평균을 내지 않아요: 자료 이용 조건이 변경금지) */
export function airOf(items) {
  const rows = items.map((x) => ({ x, time: hourOf(x.dataTime) })).filter((r) => r.time);
  const last = rows.reduce((a, r) => (r.time > a ? r.time : a), "");
  const out = {};
  for (const [city, p] of Object.entries(PLACES)) {
    const pick = (names) => { const found = names.flatMap((name) => rows.filter((r) => r.x.stationName === name && p.sido.includes(r.x.sidoName)))
      .filter((r) => Date.parse(`${last}Z`) - Date.parse(`${r.time}Z`) <= 2 * 3600_000)
      .map(({ x, time }) => ({ at: x.stationName, time, pm10: valueOf(x.pm10Value, x.pm10Grade1h, [30, 80, 150]), pm25: valueOf(x.pm25Value, x.pm25Grade1h, [15, 35, 75]) }));
    return found.find((r) => r.pm10 && r.pm25) || found.find((r) => r.pm10 || r.pm25); };
    const one = pick(p.at), road = one ? null : pick(p.road || []);
    if (one) out[city] = one; else if (road) out[city] = { ...road, road: true };
  }
  return out;
}

// ---- 기상특보 ----
/** 괄호 밖의 쉼표로만 나눠요 */
export function split(s) {
  const out = [""];
  let deep = 0;
  for (const c of s) {
    if (c === "(") deep++; else if (c === ")") deep--;
    if (c === "," && deep === 0) out.push(""); else out[out.length - 1] += c;
  }
  return out.map((x) => x.trim()).filter(Boolean);
}
/** "강원도(강릉평지, 동해평지)" → ["강원도", "강릉평지, 동해평지"] */
const open = (s) => { const m = /^([^(]+)\((.*)\)$/s.exec(s); return m ? [m[1].trim(), m[2].trim()] : [s, ""]; };
const OUT = / 제외$/;

/** 이 도시에 해당하면 덧붙일 말("" = 전체, "평지" · "군위 제외" = 일부), 아니면 null */
export function noteFor(p, regions) {
  for (const r of regions) {
    const [top, inside] = open(r);
    if (!p.up.includes(top)) continue;
    if (!inside || !p.name || p.name.includes(top)) return inside;
    const parts = split(inside.replace(OUT, "")), mine = parts.map((x) => ({ x, n: p.name.find((n) => x.startsWith(n)) })).filter((x) => x.n);
    // 도시 이름 뒤에 남는 말: "강릉평지" → "평지", "포항" · "수원시" → "", "신안(흑산면 제외)" → "흑산면 제외"
    const rest = mine.map(({ x, n }) => x.slice(n.length).replace(/^시(?=$|\()/, "").replace(/^\((.*)\)$/, "$1"));
    if (OUT.test(inside)) { if (rest.includes("")) continue; return rest.length ? `${rest.join(" · ")} 제외` : ""; }
    if (rest.length) return rest.includes("") ? "" : rest.join(" · ");
  }
  return null;
}
/** 특보발효현황 글(t6)을 도시별로: { 춘천: [{ name: "대설주의보", note: "" }] } */
export function warnOf(text) {
  const out = {};
  for (const line of text.split(/(?:^|\s)o\s+/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^([^:()]+?)\s*:\s*(.+)$/s.exec(line);
    if (!m) { if (line === "없음") continue; throw new Error("특보 글의 모양이 달라요"); }
    const regions = split(m[2].replace(/\s+/g, " "));
    for (const [city, p] of Object.entries(PLACES)) {
      const note = noteFor(p, regions);
      if (note !== null) (out[city] ||= []).push({ name: m[1].trim(), note });
    }
  }
  // 경보가 먼저
  for (const list of Object.values(out)) list.sort((a, b) => Number(b.name.endsWith("경보")) - Number(a.name.endsWith("경보")));
  return out;
}
/** 202612280000 → "2026-12-28T00:00" */
const stamp = (n) => { const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(String(n)); if (!m) throw new Error("특보 시각이 아니에요"); return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`; };
export function statusOf(items) {
  const it = [...items].sort((a, b) => Number(b.tmFc) - Number(a.tmFc) || Number(b.tmSeq) - Number(a.tmSeq))[0];
  if (!it || typeof it.t6 !== "string" || !it.t6.trim()) throw new Error("특보 글이 비었어요");
  return { time: stamp(it.tmEf), city: warnOf(it.t6) };
}

// ---- 받아오기 ----
async function ask(path, query) {
  const raw = (process.env.DATA_GO_KR_KEY || "").trim(), key = raw.includes("%") ? raw : encodeURIComponent(raw);
  if (!raw) throw new Error("DATA_GO_KR_KEY가 없어요");
  let why = "";
  for (let k = 0; k < 3; k++) {
    if (k) await new Promise((r) => setTimeout(r, 10_000 * k));
    try {
      const res = await fetch(`https://apis.data.go.kr/${path}?serviceKey=${key}&${new URLSearchParams(query)}`, { signal: AbortSignal.timeout(30_000) });
      const { header, body } = JSON.parse(await res.text()).response;
      if (header.resultCode !== "00") { why = `답 번호 ${header.resultCode}`; continue; }
      return Array.isArray(body.items) ? body.items : [body.items.item].flat();
    } catch (e) { why = e instanceof Error ? e.name : "오류"; } // 주소에 키가 있어서 오류 글은 그대로 안 적어요
  }
  throw new Error(why);
}

async function main(before, to) {
  let old = {};
  try { if (existsSync(before)) old = JSON.parse(readFileSync(before, "utf8")) || {}; } catch { /* 처음부터 */ }
  const one = async (name, what, go) => {
    try { return { at: new Date().toISOString(), ...(await go()) }; }
    catch (e) { console.log(`::warning title=${what}::못 받았어요 (${e.message}). 지난 자료를 그대로 둬요`); return old[name]; }
  };
  const [air, warn] = await Promise.all([
    one("air", "대기질", async () => {
      const items = await ask("B552584/ArpltnInforInqireSvc/getCtprvnRltmMesureDnsty", { returnType: "json", numOfRows: "1000", pageNo: "1", sidoName: "전국", ver: "1.3" }), city = airOf(items);
      const none = Object.keys(PLACES).filter((c) => !city[c]);
      // 왜 비었는지 나중에 알 수 있게, 그 시도에서 받은 것을 그대로 적어요 (측정 시각별 개수와 앞 몇 곳)
      for (const c of none) {
        const mine = items.filter((x) => PLACES[c].sido.includes(x.sidoName)), count = {};
        for (const x of mine) { const k = `${x.dataTime ?? "시각 없음"} ${num(x.pm10Value) === null && num(x.pm25Value) === null ? "값 없음" : "값 있음"}`; count[k] = (count[k] || 0) + 1; }
        console.log(`${c}: 전체 ${items.length}곳 중 ${mine.length}곳 ${JSON.stringify(count)}`);
        for (const x of [...mine.filter((x) => PLACES[c].at.includes(x.stationName)), ...mine].slice(0, 8)) console.log(`  ${x.stationName} ${x.dataTime} 미세 ${x.pm10Value}(${x.pm10Flag}) 초미세 ${x.pm25Value}(${x.pm25Flag})`);
        if (!mine.length) console.log(`  시도 이름: ${[...new Set(items.map((x) => x.sidoName))].join(", ")}`);
      }
      if (none.length === Object.keys(PLACES).length) throw new Error("맞는 측정소가 없어요");
      if (none.length) console.log(`::warning title=대기질::값이 없는 도시 ${none.join(", ")}`);
      return { city };
    }),
    one("warn", "기상특보", async () => statusOf(await ask("1360000/WthrWrnInfoService/getPwnStatus", { numOfRows: "10", pageNo: "1", dataType: "JSON" })))
  ]);
  // 하나도 없으면 안 적어요 (빈 파일이 지난 자료를 덮지 않게). 파일이 없으면 weather.yml도 안 올려요
  if (!air && !warn) { console.log("::warning title=날씨::올릴 자료가 없어요. 지난 자료를 그대로 둬요"); return; }
  writeFileSync(to, JSON.stringify({ air, warn }));
  for (const [c, a] of Object.entries(air?.city || {})) console.log(`${c} ${a.at} ${a.time} 미세 ${a.pm10?.v ?? "-"} 초미세 ${a.pm25?.v ?? "-"} | ${(warn?.city[c] || []).map((w) => w.name + (w.note && `(${w.note})`)).join(", ") || "특보 없음"}`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2], process.argv[3]);
