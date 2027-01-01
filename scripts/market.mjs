// 경제 지표를 출처에서 받아 앱이 읽을 작은 파일 하나로 추려요. .github/workflows/market.yml이 하루에 몇 번 돌려요
// 지표마다 따로 받아서, 하나가 실패해도 나머지는 새로 올리고 실패한 것은 지난 값을 그대로 둬요
// 키는 GitHub 시크릿에만 있고 로그에도 안 적어요: DATA_GO_KR_KEY(공공데이터포털) · ECOS_KEY(한국은행, 없으면 그 지표만 건너뛰어요)
// 쓰는 법: node scripts/market.mjs 지난파일.json 새파일.json
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { EVENT_KINDS, SERIES } from "./market-list.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), DAY = 86400_000, HOUR = 3600_000;
const DATE = /^\d{4}-\d\d-\d\d$/;
const isDay = (d) => DATE.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));
const noOf = (d) => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY);
const dateOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);

// ---- 모양 바꾸기 (값들은 [날짜, 값]의 목록. 오래된 것부터) ----
/** 날짜순으로, 같은 날은 뒤의 것, 이상한 값은 빼고 */
export function tidy(rows) {
  const by = new Map();
  for (const [d, v] of rows) if (isDay(d) && typeof v === "number" && Number.isFinite(v)) by.set(d, v);
  return [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
/** 지난 값 위에 새로 받은 값을 얹어요 */
export const merge = (old, now) => tidy([...old, ...now]);
/** 최근 400일은 하루하루, 그보다 오래된 것은 한 주에 하나(그 주의 마지막 값)와 그달의 최저 · 최고 (화면에 적는 최저 · 최고가 빠지지 않게). 10년보다 오래된 것은 빼요
 * step: 값이 바뀐 날과 맨 끝 날만 · month: 그대로 */
export function thin(rows, kind, keepFrom) {
  const list = rows.filter((r) => r[0] >= keepFrom);
  // 10년 전에 이미 정해져 있던 금리를 첫날 값으로
  const before = rows.filter((r) => r[0] < keepFrom).pop();
  if (kind === "step") {
    const all = before ? [[keepFrom, before[1]], ...list.filter((r) => r[0] > keepFrom)] : list;
    return all.filter((r, k) => k === 0 || k === all.length - 1 || r[1] !== all[k - 1][1]);
  }
  if (kind === "month" || !list.length) return list;
  const near = noOf(list[list.length - 1][0]) - 400, week = (d) => Math.floor((noOf(d) + 3) / 7); // 1970-01-01은 목요일이라 +3이면 월요일부터
  const low = new Map(), high = new Map();
  for (const r of list) {
    const m = r[0].slice(0, 7);
    if (!low.has(m) || r[1] < low.get(m)[1]) low.set(m, r);
    if (!high.has(m) || r[1] > high.get(m)[1]) high.set(m, r);
  }
  return list.filter((r, k) => noOf(r[0]) >= near || k === list.length - 1 || week(list[k + 1][0]) !== week(r[0]) || low.get(r[0].slice(0, 7)) === r || high.get(r[0].slice(0, 7)) === r);
}
/** [날짜, 값]들 ↔ 파일에 적는 모양: 첫 날짜 · 앞 값과의 날짜 차이 · 값 */
export const pack = (rows) => ({ from: rows[0][0], g: rows.map((r, k) => (k ? noOf(r[0]) - noOf(rows[k - 1][0]) : 0)), v: rows.map((r) => r[1]) });
export function unpack(x) {
  if (!x || !isDay(x.from) || !Array.isArray(x.g) || !Array.isArray(x.v) || x.g.length !== x.v.length) return [];
  let n = noOf(x.from);
  return x.g.every(Number.isInteger) ? tidy(x.v.map((v, k) => [dateOf((n += x.g[k])), v])) : [];
}
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

/** 한 달에 하나인 지수 → 1년 전 같은 달보다 몇 %. 어느 한쪽이 비면 그 달은 비워요 */
export function yoy(rows) {
  const by = new Map(rows);
  return rows.flatMap(([d, v]) => { const was = by.get(`${Number(d.slice(0, 4)) - 1}${d.slice(4)}`); return was ? [[d, round((v / was - 1) * 100, 1)]] : []; });
}

// ---- 출처마다 읽는 법 ----
/** CSV 한 줄을 칸으로. 따옴표 안의 쉼표는 나누지 않아요 */
export function cells(line) {
  const out = [""];
  let quoted = false;
  for (let k = 0; k < line.length; k++) {
    const c = line[k];
    if (c === '"') { if (quoted && line[k + 1] === '"') { out[out.length - 1] += '"'; k++; } else quoted = !quoted; }
    else if (c === "," && !quoted) out.push("");
    else out[out.length - 1] += c;
  }
  return out;
}
export function csv(text) {
  const [head, ...rows] = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map(cells);
  return rows.map((r) => Object.fromEntries(head.map((h, k) => [h, r[k]])));
}
const num = (s) => (/^-?\d+(\.\d+)?$/.test(String(s ?? "").replace(/,/g, "").trim()) ? Number(String(s).replace(/,/g, "")) : NaN);

/** ECB: 1유로에 얼마인지 → 1달러 · 100엔에 몇 원인지. 세 값이 다 있는 날만 */
export function ecbOf(text) {
  const day = new Map();
  for (const r of csv(text)) { const d = day.get(r.TIME_PERIOD) || {}; d[r.CURRENCY] = num(r.OBS_VALUE); day.set(r.TIME_PERIOD, d); }
  const usd = [], jpy = [];
  for (const [d, x] of day) { if (x.KRW > 0 && x.USD > 0) usd.push([d, round(x.KRW / x.USD, 2)]); if (x.KRW > 0 && x.JPY > 0) jpy.push([d, round((x.KRW / x.JPY) * 100, 2)]); }
  return { usdkrw: tidy(usd), jpykrw: tidy(jpy) };
}
/** 미국 재무부: 날짜가 12/31/2026 꼴 */
export function ustOf(text) {
  const rows = csv(text), day = (s) => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s || ""); return m ? `${m[3]}-${m[1]}-${m[2]}` : ""; };
  return { us2y: tidy(rows.map((r) => [day(r.Date), num(r["2 Yr"])])), us10y: tidy(rows.map((r) => [day(r.Date), num(r["10 Yr"])])) };
}
/** 뉴욕 연준: 목표 범위의 위쪽 값 */
export const fedOf = (json) => tidy(json.refRates.map((r) => [r.effectiveDate, num(r.targetRateTo)]));
/** EIA 표: 한 줄이 한 주("2026 Dec-21 to Dec-25"), 칸은 월요일부터 금요일 */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function eiaOf(html) {
  const out = [];
  for (const [, row] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const td = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1].replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim());
    const m = /^(\d{4})\s+([A-Z][a-z]{2})-\s?(\d{1,2})\s+to\s+/.exec(td[0] || "");
    if (!m || td.length < 6) continue;
    const from = Date.UTC(Number(m[1]), MON.indexOf(m[2]), Number(m[3])) / DAY;
    if (new Date(from * DAY).getUTCDay() !== 1) throw new Error("EIA 표의 한 주가 월요일에 시작하지 않아요");
    for (let k = 0; k < 5; k++) out.push([dateOf(from + k), num(td[k + 1])]);
  }
  return tidy(out);
}
/** BLS: 한 달 값. 비어 있는 달("-")은 빼요. 날짜는 그 달 1일로 */
export function blsOf(json) {
  if (json.status !== "REQUEST_SUCCEEDED") throw new Error(`BLS ${json.status}`);
  return Object.fromEntries(json.Results.series.map((s) => [s.seriesID, tidy(s.data.filter((x) => /^M(0\d|1[0-2])$/.test(x.period)).map((x) => [`${x.year}-${x.period.slice(1)}-01`, num(x.value)]))]));
}
/** 비트코인: Coin Metrics가 하루에 하나씩 */
export const btcOf = (json) => tidy(json.data.map((x) => [String(x.time).slice(0, 10), round(num(x.PriceUSD), 2)]));
/** 금융위원회: basDt(20261230) · clpr(종가). pick: 이 종목만 */
export function krxOf(json, pick) {
  const body = json?.response?.body, items = [body?.items?.item ?? []].flat();
  return tidy(items.filter(pick).map((x) => [String(x.basDt).replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3"), num(x.clpr)]));
}
/** 한국은행 ECOS: TIME이 20261230 또는 202612 */
export function ecosOf(json) {
  const rows = json?.StatisticSearch?.row;
  if (!Array.isArray(rows)) throw new Error(json?.RESULT?.CODE || "ECOS 답이 달라요");
  return tidy(rows.map((r) => [String(r.TIME).replace(/^(\d{4})(\d\d)(\d\d)?$/, (_, y, m, d) => `${y}-${m}-${d || "01"}`), num(r.DATA_VALUE)]));
}

// ---- 받아오기 ----
const UA = "news-briefing (https://github.com/usagii809/news-briefing)";
/** 세 번까지. 주소에 키가 있을 수 있어서 오류 글에 주소를 안 적어요 */
async function get(url, { json = false, ...init } = {}) {
  let why = "";
  for (let k = 0; k < 3; k++) {
    if (k) await new Promise((r) => setTimeout(r, 10_000 * k));
    try {
      const res = await fetch(url, { ...init, headers: { "user-agent": UA, ...init.headers }, signal: AbortSignal.timeout(30_000) });
      const text = await res.text();
      if (!res.ok) { why = `HTTP ${res.status}`; if (res.status === 401 || res.status === 403) break; continue; }
      if (!json) return text;
      try { return JSON.parse(text); } catch { why = /SERVICE[ _A-Z]+|<returnAuthMsg>([^<]+)/.exec(text)?.[0].slice(0, 60) || "JSON이 아니에요"; }
    } catch (e) { why = e instanceof Error ? e.name : "오류"; }
  }
  throw new Error(why);
}
const key = (name) => { const raw = (process.env[name] || "").trim(); if (!raw) throw new Skip(`${name}가 없어요`); return raw.includes("%") ? raw : encodeURIComponent(raw); };
/** 실패가 아니라 아직 준비가 안 된 것 */
class Skip extends Error {}
const flat = (d) => d.replaceAll("-", "");

const krx = async (path, query, pick, from) => {
  const url = `https://apis.data.go.kr/1160100/${path}?serviceKey=${key("DATA_GO_KR_KEY")}&${new URLSearchParams({ resultType: "json", numOfRows: "10000", pageNo: "1", beginBasDt: flat(from), ...query })}`;
  const json = await get(url, { json: true }), rows = krxOf(json, pick);
  if (!rows.length) throw new Error(`맞는 종목이 없어요 (${json?.response?.header?.resultCode ?? "?"}, ${json?.response?.body?.totalCount ?? "?"}건)`);
  return rows;
};
/** ECOS는 지표마다 따로: 하나가 안 돼도 나머지는 받게 */
const ecos = async (path, cycle, from, to) => ecosOf(await get(`https://ecos.bok.or.kr/api/StatisticSearch/${key("ECOS_KEY")}/json/kr/1/10000/${path[0]}/${cycle}/${from}/${to}/${path.slice(1).join("/")}`, { json: true }));

/** 한 번에 받는 것끼리 묶은 목록. old(id): 지난 값 · full: 처음이라 10년 치가 필요한지 */
const GET = [
  { name: "코스피", ids: ["kospi"], run: async ({ from, since }) => ({ kospi: await krx("GetMarketIndexInfoService_V3/getStockMarketIndex_V3", { idxNm: "코스피" }, (x) => x.idxNm === "코스피", since("kospi") || from) }) },
  { name: "코스닥", ids: ["kosdaq"], run: async ({ from, since }) => ({ kosdaq: await krx("GetMarketIndexInfoService_V3/getStockMarketIndex_V3", { idxNm: "코스닥" }, (x) => x.idxNm === "코스닥", since("kosdaq") || from) }) },
  { name: "국내 금", ids: ["gold"], run: async ({ from, since }) => ({ gold: await krx("GetGeneralProductInfoService_V3/getGoldPriceInfo_V3", {}, (x) => /^금 99\.99[_ ]?1 ?kg$/i.test(x.itmsNm), since("gold") || from) }) },
  { name: "환율", ids: ["usdkrw", "jpykrw"], run: async ({ from }) => ecbOf(await get(`https://data-api.ecb.europa.eu/service/data/EXR/D.USD+JPY+KRW.EUR.SP00.A?startPeriod=${from}&format=csvdata`)) },
  {
    name: "미국 국채", ids: ["us10y", "us2y"], run: async ({ from, since, today }) => {
      const out = { us10y: [], us2y: [] }, last = Number(today.slice(0, 4));
      for (let y = since("us10y") && since("us2y") ? last - 1 : Number(from.slice(0, 4)); y <= last; y++) {
        let text = "";
        try {
          text = await get(`https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${y}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${y}&page&_format=csv`);
        } catch (e) { if (y !== last || today.slice(5) > "01-07") throw new Error(`${y}년 ${e.message}`); }
        if (!text.includes("\n")) continue; // 새해 첫 며칠은 그해 파일이 없거나 비어 있어요
        const x = ustOf(text);
        out.us10y.push(...x.us10y); out.us2y.push(...x.us2y);
      }
      return out;
    }
  },
  { name: "미국 기준금리", ids: ["fed"], run: async ({ from, today }) => ({ fed: fedOf(await get(`https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=${from}&endDate=${today}`, { json: true })) }) },
  { name: "WTI유", ids: ["wti"], run: async () => ({ wti: eiaOf(await get("https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RWTC&f=D")) }) },
  { name: "브렌트유", ids: ["brent"], run: async () => ({ brent: eiaOf(await get("https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RBRTE&f=D")) }) },
  { name: "비트코인", ids: ["btc"], run: async ({ from, since }) => ({ btc: btcOf(await get(`https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&page_size=10000&start_time=${since("btc") || from}`, { json: true })) }) },
  {
    // 키 없이는 하루 25번까지라, 받은 지 20시간이 안 됐으면 쉬어요
    name: "미국 물가 · 고용", ids: ["uscpi", "usjob"], every: 20 * HOUR, run: async ({ today }) => {
      const y = Number(today.slice(0, 4)), cpi = [], job = [];
      for (const [a, b] of [[y - 12, y - 7], [y - 6, y]]) {
        const x = blsOf(await get("https://api.bls.gov/publicAPI/v1/timeseries/data/", { json: true, method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seriesid: ["CUUR0000SA0", "LNS14000000"], startyear: String(a), endyear: String(b) }) }));
        cpi.push(...x.CUUR0000SA0); job.push(...x.LNS14000000);
      }
      return { uscpi: yoy(tidy(cpi)), usjob: tidy(job) };
    }
  },
  {
    // 직접 적어 둔 표(market-bok.json). 사흘 안에 ECOS에서 받았으면 그것을 써요
    name: "한국 기준금리 표", ids: ["bok"], local: true, run: async ({ got }) => { if (Date.now() - Date.parse(got["한국 기준금리"]) < 3 * DAY) throw new Skip("ECOS에서 받아요"); return bokOf(JSON.parse(readFileSync(join(HERE, "market-bok.json"), "utf8"))); }
  },
  { name: "한국 기준금리", ids: ["bok"], every: 2 * HOUR, run: async ({ from, today }) => ({ bok: await ecos(["722Y001", "0101000"], "D", flat(from), flat(today)) }) },
  { name: "한국 국고채", ids: ["kr3y"], every: 2 * HOUR, run: async ({ from, today }) => ({ kr3y: await ecos(["817Y002", "010200000"], "D", flat(from), flat(today)) }) },
  { name: "한국 물가", ids: ["krcpi"], every: 2 * HOUR, run: async ({ from, today }) => ({ krcpi: yoy(await ecos(["901Y009", "0"], "M", `${Number(from.slice(0, 4)) - 2}01`, flat(today).slice(0, 6))) }) },
  { name: "한국 실업률", ids: ["krjob"], every: 2 * HOUR, run: async ({ from, today }) => ({ krjob: await ecos(["901Y027", "I61BC", "I28B"], "M", `${Number(from.slice(0, 4)) - 1}01`, flat(today).slice(0, 6)) }) }
];
/** 기준금리 표 검사 */
export function checkBok(x, today) {
  let rows;
  try { rows = bokOf(x).bok; } catch (e) { return [e.message]; }
  const bad = [];
  if (x.checked > today) bad.push("market-bok.json의 checked가 오늘보다 뒤예요");
  if (rows[0][0] > dateOf(noOf(today) - 3670)) bad.push("10년 전의 기준금리부터 적혀 있어야 해요");
  if (x.changes.some(([d]) => d === "2018-04-20")) bad.push("2018년 4월 20일 2.0%는 한국은행 표에 잘못 적힌 것이라 빼요 (docs/market.md)");
  for (let k = 1; k < rows.length; k++) if (Math.abs(rows[k][1] - rows[k - 1][1]) > 0.5 || rows[k][1] < 0) bad.push(`기준금리가 한 번에 너무 많이 바뀌었어요 (${rows[k].join(" ")})`);
  return bad;
}
/** 적어 둔 기준금리 표: 바뀐 날들과, 마지막으로 확인한 날(checked)까지 */
export function bokOf(x) {
  const rows = tidy(x.changes);
  if (!rows.length || !DATE.test(x.checked) || x.checked < rows[rows.length - 1][0]) throw new Error("market-bok.json의 모양이 달라요");
  return { bok: merge(rows, [[x.checked, rows[rows.length - 1][1]]]) };
}

/** 일정 검사. 틀리면 배포 전에 테스트가 막아요 */
export function checkEvents(list) {
  const bad = [], seen = new Set();
  list.forEach((e, k) => {
    const at = `${k + 1}번째 일정(${e.name})`, id = `${e.date}|${e.name}`;
    if (typeof e.name !== "string" || !e.name.trim()) bad.push(`${at}: 이름이 없어요`);
    if (!isDay(e.date) || dateOf(noOf(e.date)) !== e.date) bad.push(`${at}: 날짜가 이상해요`);
    if (e.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)) bad.push(`${at}: 시각이 이상해요`);
    if (!Object.hasOwn(EVENT_KINDS, e.kind)) bad.push(`${at}: 모르는 종류예요`);
    if (typeof e.sure !== "boolean") bad.push(`${at}: 확정(sure)인지 안 적었어요`);
    if (!/^https:\/\//.test(e.src || "")) bad.push(`${at}: 확인한 주소(src)가 없어요`);
    if (seen.has(id)) bad.push(`${at}: 두 번 적혔어요`);
    seen.add(id);
  });
  return bad;
}
/** 지난 일주일부터 앞으로 반년 치만, 날짜와 시각 순서로 */
export function eventsFor(list, today) {
  const a = dateOf(noOf(today) - 7), b = dateOf(noOf(today) + 190);
  return list.filter((e) => e.date >= a && e.date <= b).map(({ src: _, ...e }) => e).sort((x, y) => (x.date + (x.time || "99") < y.date + (y.time || "99") ? -1 : 1));
}

async function main(before, to) {
  let old = {};
  try { if (existsSync(before)) old = JSON.parse(readFileSync(before, "utf8")) || {}; } catch { /* 처음부터 */ }
  const now = Date.now(), today = new Date(now + 9 * HOUR).toISOString().slice(0, 10);
  const from = dateOf(Date.UTC(Number(today.slice(0, 4)) - 10, Number(today.slice(5, 7)) - 1, 1) / DAY - 14);
  const kindOf = Object.fromEntries(SERIES.map((s) => [s.id, s.kind]));
  const series = { ...old.series }, got = { ...old.got };
  for (const k of Object.keys(series)) if (!kindOf[k]) delete series[k];
  const rowsOf = (id) => unpack(series[id]);
  /** 지난 값이 있으면 마지막 날의 한 달 전부터만 다시 받아요 */
  const since = (id) => { const r = rowsOf(id); return r.length ? dateOf(noOf(r[r.length - 1][0]) - 31) : ""; };
  let fresh = 0;
  const one = async (g) => {
    if (g.every && now - Date.parse(got[g.name]) < g.every) { console.log(`${g.name}: 받은 지 얼마 안 돼서 쉬어요`); return; }
    try {
      const out = await g.run({ from, since, today, got }), next = {};
      for (const id of g.ids) {
        const was = rowsOf(id), kind = kindOf[id];
        // 지난 값과 합치기 전에 봐요. 빈 답이나 잘린 답이 성공으로 넘어가지 않게
        if (!out[id]?.length) throw new Error(`${id} 값이 비었어요`);
        if (kind === "step" && was.length && out[id][0][0] > dateOf(noOf(was[0][0]) + 60)) throw new Error(`${id} 옛 값이 빠졌어요`);
        const rows = thin(kind === "step" ? tidy(out[id]) : merge(was, out[id]), kind, kind === "month" ? dateOf(noOf(from) - 190) : from), last = rows[rows.length - 1];
        next[id] = pack(rows);
        console.log(`${id}: ${rows.length}개, ${rows[0][0]} ~ ${last[0]} = ${last[1]}`);
      }
      Object.assign(series, next);
      got[g.name] = new Date().toISOString();
      if (!g.local) fresh++;
    } catch (e) {
      if (e instanceof Skip) console.log(`${g.name}: 건너뛰어요 (${e.message})`);
      else console.log(`::warning title=${g.name}::못 받았어요 (${e.message}). 지난 값을 그대로 둬요`);
    }
  };
  // 적어 둔 표를 먼저 놓고, 나머지는 한꺼번에 (한 곳이 늦어도 다 같이 늦지 않게)
  for (const g of GET.filter((x) => x.local)) await one(g);
  await Promise.all(GET.filter((x) => !x.local).map(one));
  let events = old.events || [];
  try { events = eventsFor(JSON.parse(readFileSync(join(HERE, "market-events.json"), "utf8")).events, today); }
  catch (e) { console.log(`::warning title=일정::읽지 못해서 지난 일정을 그대로 둬요 (${e instanceof Error ? e.name : "오류"})`); }
  if (!fresh) { console.log("::warning title=지표::하나도 못 받아서 올리지 않아요"); return; }
  writeFileSync(to, JSON.stringify({ at: new Date().toISOString(), series, got, events }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2], process.argv[3]);
