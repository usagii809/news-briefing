// 기사 속 그림(figs)의 모양 검사. 그리는 건 src/ui/Figure.tsx, 형식 설명은 docs/figures.md
// 화면이 깨지거나 뜻이 틀린 그림이 올라가지 않게, 올리기 전과 배포할 때 똑같이 봐요
import { ICONS } from "./fig-icons.mjs";
import { MAPS, SPOTS, areasOf, inside, placeOf, project, similar } from "./map-lib.mjs";

export const FIGS = ["map", "links", "dots", "spans", "bars", "cols", "line", "slope", "share", "change", "timeline", "flow", "route", "table"];
const str = (v) => typeof v === "string" && v.trim() !== "";
const num = (v) => typeof v === "number" && Number.isFinite(v);
const list = (v, min, max) => Array.isArray(v) && v.length >= min && v.length <= max;
const COMMON = ["type", "title", "note", "desc", "source", "after"];
/** 종류마다 쓰는 칸 */
const KEYS = {
  map: ["map", "asof", "zoom", "unit", "sign", "rows", "keys", "spots", "moves"], links: ["hub", "from", "to"], dots: ["of", "unit", "icon", "rows"], spans: ["asof", "rows"],
  bars: ["unit", "sign", "rows", "base"], cols: ["unit", "sign", "rows"], line: ["unit", "x", "lines"], slope: ["unit", "x", "lines", "guess"], share: ["unit", "rows"], change: ["unit", "from", "to"],
  timeline: ["rows"], flow: ["steps", "cases"], route: ["stops"], table: ["cols", "rows"]
};
/** 역의 상태 · 타임라인의 때 */
export const STOPS = ["운행", "공사", "계획"];
export const WHENS = ["지남", "지금", "예정"];
/** 본문을 문단으로 (after가 가리키는 순서)
 * @param {string} body @returns {string[]} */
export const parasOf = (body) => body.split(/\n{2,}/);

const only = (o, keys) => (o && typeof o === "object" && !Array.isArray(o) ? Object.keys(o).filter((k) => !keys.includes(k)) : ["모양이 { }가 아니에요"]);

const day = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON?.()?.slice(0, 10) === v;
const icon = (v) => v === undefined || (str(v) && Object.hasOwn(ICONS, v));
const ICON_HELP = `icon은 ${Object.keys(ICONS).join(" · ")} 가운데 하나예요`;
/** 2027 · 2027-03 · 2027-03-15 */
const when = (v) => typeof v === "string" && (/^\d{4}$/.test(v) || (/^\d{4}-\d{2}$/.test(v) && day(`${v}-01`)) || day(v));
const arr = (v) => (Array.isArray(v) ? v : []);

/** 지도: 이름이 바탕 지도에 있는지, 직접 적은 좌표가 그 지역 안인지까지 봐요 */
function checkMap(f, need, readMap) {
  need(Object.hasOwn(MAPS, f.map), `map은 ${Object.keys(MAPS).join(" · ")} 가운데 하나예요`);
  need(day(f.asof), "asof(기준일)는 YYYY-MM-DD예요");
  need(f.rows || f.keys || f.spots || f.moves, "rows(값), keys(구분), spots(장소), moves(화살표) 가운데 하나는 있어야 해요");
  need(!(f.rows && f.keys), "rows(값으로 칠하기)와 keys(구분해 칠하기)는 같이 못 써요");
  const names = (v, lo, hi) => list(v, lo, hi) && v.every(str) && new Set(v).size === v.length;
  need(f.rows === undefined || (list(f.rows, 2, 60) && f.rows.every((r) => !only(r, ["name", "value"]).length && str(r.name) && num(r.value)) && new Set(f.rows.map((r) => r.name)).size === f.rows.length), "rows는 이름이 안 겹치는 { name, value } 2~60개예요");
  need(f.keys === undefined || (list(f.keys, 1, 3) && f.keys.every((k) => !only(k, ["name", "areas", "partly"]).length && str(k.name) && names(k.areas, 1, 60) && (k.partly === undefined || typeof k.partly === "boolean"))), "keys는 { name, areas, partly } 1~3개예요");
  need(new Set(arr(f.keys).map((k) => k?.name)).size === arr(f.keys).length, "keys에 같은 이름이 또 있어요");
  need(new Set(arr(f.moves).map((v) => `${v?.from}|${v?.to}`)).size === arr(f.moves).length, "moves에 같은 화살표가 또 있어요. 하나로 합쳐 what에 적어요");
  need(f.spots === undefined || (list(f.spots, 1, 9) && f.spots.every((s) => !only(s, ["name", "what", "kind", "at", "in"]).length && str(s.name) && s.name.length <= 14 && (s.what === undefined || str(s.what)) && SPOTS.includes(s.kind))), `spots는 { name(14자까지), what, kind, at, in } 1~9개이고 kind는 ${SPOTS.join(" · ")}예요`);
  need(f.moves === undefined || (list(f.moves, 1, 4) && f.moves.every((m) => !only(m, ["from", "to", "what"]).length && str(m.from) && str(m.to) && str(m.what) && m.from !== m.to)), "moves는 { from, to, what } 1~4개예요");
  need(f.zoom === undefined || names(f.zoom, 1, 12), "zoom은 확대할 이름 1~12개예요");
  const m = readMap && Object.hasOwn(MAPS, f.map) ? readMap(f.map) : null;
  if (!m) return;
  const lost = (n, what) => { const near = similar(m, n); need(false, `${f.map} 지도에 없는 ${what}이에요: ${n}${near.length ? ` (비슷한 이름: ${near.join(", ")})` : ""}`); };
  const used = new Map();
  for (const [n, k] of [...arr(f.rows).map((r) => [r?.name, "값"]), ...arr(f.keys).flatMap((k) => arr(k?.areas).map((a) => [a, k?.name]))]) {
    if (!str(n)) continue;
    const g = areasOf(m, n);
    if (!g) { lost(n, "지역"); continue; }
    for (const a of g) { need(!used.has(a), `${a}을(를) 두 번 칠했어요 (${used.get(a)}, ${k})`); used.set(a, k); }
  }
  const spots = new Set();
  for (const s of arr(f.spots)) {
    if (!str(s?.name)) continue;
    need(!spots.has(s.name), `spots에 같은 이름이 또 있어요: ${s.name}`);
    spots.add(s.name);
    if (s.at === undefined) { if (!placeOf(m, s.name)) lost(s.name, "장소"); need(s.in === undefined, `${s.name}: in은 at과 같이 써요`); continue; }
    if (!list(s.at, 2, 2) || !s.at.every(num)) { need(false, `${s.name}: at은 [위도, 경도]예요`); continue; }
    const p = project(m, s.at);
    need(p[0] >= 0 && p[0] <= m.w && p[1] >= 0 && p[1] <= m.h, `${s.name}: at이 ${f.map} 지도 밖이에요 ([위도, 경도] 순서인지 봐요)`);
    const all = [...m.areas, ...(m.back || [])];
    if (s.in === "바다") need(!all.some((a) => inside(a, p) && deep(a, p)), `${s.name}: 바다라고 적었는데 at이 땅 위예요`);
    else {
      const g = str(s.in) ? areasOf(m, s.in) || (all.some((a) => a.n === s.in) ? [s.in] : null) : null;
      need(g, `${s.name}: at을 쓰면 in에 그곳이 든 지역 이름(바다면 "바다")을 적어요${str(s.in) ? `. 지도에 없는 이름: ${s.in}` : ""}`);
      if (g) need(all.some((a) => g.includes(a.n) && inside(a, p, 2)), `${s.name}: at이 ${s.in} 안이 아니에요`);
    }
  }
  const known = (n) => spots.has(n) || placeOf(m, n);
  const spotAt = (n) => { const s = arr(f.spots).find((v) => v?.name === n); return s?.at && list(s.at, 2, 2) && s.at.every(num) ? project(m, s.at) : placeOf(m, n); };
  for (const v of arr(f.moves)) {
    for (const n of [v?.from, v?.to]) if (str(n) && !known(n)) lost(n, "장소");
    const [a, b] = [v?.from, v?.to].map((n) => (str(n) && known(n) ? spotAt(n) : null));
    need(!a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) >= 4, `${v?.from}과 ${v?.to}: 너무 가까워서 화살표가 안 보여요`);
  }
  for (const n of arr(f.zoom)) if (str(n) && !known(n)) lost(n, "이름");
}
/** 바닷가가 아니라 땅 안쪽인지 (경계에서 2 넘게 들어간 곳) */
const deep = (a, [x, y]) => [[2, 0], [-2, 0], [0, 2], [0, -2]].every(([dx, dy]) => inside(a, [x + dx, y + dy]));

function check(f, paras, readMap) {
  const bad = [], need = (ok, msg) => { if (!ok) bad.push(msg); };
  if (!FIGS.includes(f?.type)) return [`모르는 그림이에요: ${f?.type}`];
  const odd = only(f, [...COMMON, ...KEYS[f.type]]);
  need(!odd.length, `모르는 칸이에요: ${odd.join(", ")}`);
  need(str(f.title), "title이 비었어요");
  need(str(f.source), "source(자료 출처)가 비었어요");
  need(f.note === undefined || str(f.note), "note는 글자여야 해요");
  need(f.desc === undefined || (str(f.desc) && f.desc.length <= 150), "desc는 150자까지의 글자예요");
  need(f.unit === undefined || typeof f.unit === "string", "unit은 글자여야 해요");
  need(f.sign === undefined || typeof f.sign === "boolean", "sign은 true나 false예요");
  need(Number.isInteger(f.after) && f.after >= 1 && f.after <= paras, `after는 1부터 ${paras}까지의 문단 번호예요`);
  const row = (r) => !only(r, ["name", "value"]).length && str(r.name) && num(r.value);
  const same = (l) => new Set(l).size !== l.length;
  if (f.type === "map") checkMap(f, need, readMap);
  else if (f.type === "links") {
    const node = (n) => !only(n, ["name", "what", "icon"]).length && str(n.name) && str(n.what) && icon(n.icon);
    need(!only(f.hub, ["name", "icon", "sub"]).length && str(f.hub?.name) && icon(f.hub?.icon) && (f.hub?.sub === undefined || str(f.hub.sub)), `hub는 { name, icon, sub }예요. ${ICON_HELP}`);
    need(f.from === undefined || (list(f.from, 1, 3) && f.from.every(node)), `from은 { name, what, icon } 1~3개예요. ${ICON_HELP}`);
    need(f.to === undefined || (list(f.to, 1, 6) && f.to.every(node)), `to는 { name, what, icon } 1~6개예요. ${ICON_HELP}`);
    need(arr(f.from).length + arr(f.to).length >= 2, "from과 to를 합쳐 둘 이상이어야 해요");
    need(!same([f.hub?.name, ...arr(f.from).map((n) => n?.name), ...arr(f.to).map((n) => n?.name)]), "같은 이름이 또 있어요");
  } else if (f.type === "dots") {
    need(Number.isInteger(f.of) && f.of >= 3 && f.of <= 20, "of(전체)는 3~20이에요. 그보다 크면 share나 bars를 써요");
    need(str(f.unit), "unit(명, 개 등)이 비었어요");
    need(icon(f.icon), ICON_HELP);
    need(list(f.rows, 1, 4) && f.rows.every((r) => !only(r, ["name", "on"]).length && str(r.name) && Number.isInteger(r.on) && r.on >= 0 && r.on <= f.of), "rows는 { name, on } 1~4개이고, on은 0부터 of까지의 정수예요");
    need(!same(arr(f.rows).map((r) => r?.name)), "rows에 같은 이름이 또 있어요");
  } else if (f.type === "spans") {
    need(day(f.asof), "asof(기준일)는 YYYY-MM-DD예요");
    const part = (p) => !only(p, ["from", "to", "what", "state"]).length && when(p.from) && (p.to === undefined || (when(p.to) && p.to.slice(0, p.from.length) >= p.from.slice(0, p.to.length))) && str(p.what) && WHENS.includes(p.state);
    need(list(f.rows, 1, 8) && f.rows.every((r) => !only(r, ["name", "parts"]).length && str(r.name) && list(r.parts, 1, 3) && r.parts.every(part)), `rows는 { name, parts } 1~8개, parts는 { from, to, what, state } 1~3개예요. 날짜는 2027 · 2027-03 · 2027-03-15, state는 ${WHENS.join(" · ")}`);
    need(arr(f.rows).every((r) => !same(arr(r?.parts).map((p) => `${p?.from}|${p?.what}`))), "parts에 같은 것이 또 있어요");
    need(arr(f.rows).flatMap((r) => arr(r?.parts)).length >= 2, "parts가 모두 합쳐 둘 이상이어야 해요");
    need(!same(arr(f.rows).map((r) => r?.name)), "rows에 같은 이름이 또 있어요");
    // 기준일과 상태가 어긋나면 뜻이 틀려요
    if (day(f.asof)) for (const p of arr(f.rows).flatMap((r) => arr(r?.parts))) if (when(p?.from)) {
      // 해나 달만 적은 것은 기준일도 그만큼만 잘라 견줘요
      const t = (v) => f.asof.slice(0, v.length), end = when(p.to) ? p.to : p.from;
      need(p.state !== "지남" || end <= t(end), `${p.what}: 기준일까지 안 끝났는데 지남이에요`);
      need(p.state !== "지금" || (p.from <= t(p.from) && end >= t(end)), `${p.what}: 기준일이 그 기간 밖인데 지금이에요`);
      need(p.state !== "예정" || p.from >= t(p.from), `${p.what}: 기준일보다 먼저 시작했는데 예정이에요`);
    }
  } else if (f.type === "bars" || f.type === "cols") {
    const max = f.type === "bars" ? 25 : 8;
    need(list(f.rows, 2, max) && f.rows.every(row), `rows는 { name, value } ${2}~${max}개예요`);
    need(!Array.isArray(f.rows) || !same(f.rows.map((r) => r?.name)), "rows에 같은 이름이 또 있어요");
    need(f.base === undefined || row(f.base), "base는 { name, value }예요");
  } else if (f.type === "line") {
    need(list(f.x, 3, 400) && f.x.every(str), "x는 때 이름 3~400개예요");
    need(list(f.lines, 1, 3) && f.lines.every((l) => !only(l, ["name", "values"]).length && str(l.name) && Array.isArray(l.values) && l.values.length === f.x?.length && l.values.every(num)), "lines는 { name, values } 1~3개이고, values 개수가 x와 같아야 해요");
  } else if (f.type === "slope") {
    need(list(f.x, 2, 2) && f.x.every(str), "x는 때 이름 2개예요");
    need(list(f.lines, 2, 4) && f.lines.every((l) => !only(l, ["name", "values"]).length && str(l.name) && l.name.length <= 7 && list(l.values, 2, 2) && l.values.every(num)), "lines는 { name(7자까지), values(2개) } 2~4개예요");
    need(!Array.isArray(f.lines) || !same(f.lines.map((l) => l?.name)), "lines에 같은 이름이 또 있어요");
    need(f.guess === undefined || typeof f.guess === "boolean", "guess는 true나 false예요");
    // 순위가 그대로면 X자가 안 나와서 이 그림을 쓰는 뜻이 없어요
    const v = Array.isArray(f.lines) ? f.lines.map((l) => l?.values || []) : [];
    need(v.some((a) => v.some((b) => a[0] > b[0] && a[1] < b[1])), "순위가 뒤바뀐 짝이 없어요. cols나 table을 써요");
  } else if (f.type === "share") {
    need(list(f.rows, 2, 6) && f.rows.every((r) => row(r) && r.value >= 0), "rows는 0 이상인 { name, value } 2~6개예요");
    const sum = Array.isArray(f.rows) ? f.rows.reduce((s, r) => s + (r?.value || 0), 0) : 0;
    need(f.unit !== "%" || Math.abs(sum - 100) <= 1, `%의 합이 100이 아니에요: ${Math.round(sum * 100) / 100}`);
    need(sum > 0, "합이 0이에요");
  } else if (f.type === "change") {
    need(row(f.from) && row(f.to), "from과 to는 { name, value }예요");
  } else if (f.type === "timeline") {
    need(list(f.rows, 2, 12) && f.rows.every((r) => !only(r, ["when", "what", "state"]).length && str(r.when) && str(r.what) && WHENS.includes(r.state)), `rows는 { when, what, state } 2~12개이고 state는 ${WHENS.join(" · ")}이에요`);
    const at = (f.rows || []).map?.((r) => WHENS.indexOf(r?.state)) || [];
    need(at.every((v, k) => !k || v >= at[k - 1]), "rows는 지남 → 지금 → 예정 순서예요");
  } else if (f.type === "flow") {
    const step = (s) => !only(s, ["title", "sub", "now", "icon"]).length && icon(s.icon) && str(s.title) && (s.sub === undefined || str(s.sub)) && (s.now === undefined || typeof s.now === "boolean");
    need(f.steps === undefined || (list(f.steps, 1, 8) && f.steps.every(step)), `steps는 { title, sub, now, icon } 1~8개예요. ${ICON_HELP}`);
    need(f.cases === undefined || (list(f.cases, 2, 5) && f.cases.every((c) => !only(c, ["when", "steps"]).length && str(c.when) && list(c.steps, 1, 4) && c.steps.every(step))), "cases는 { when, steps } 2~5개예요");
    need((f.steps?.length || 0) + (f.cases?.length || 0) >= 2, "steps나 cases가 둘 이상 있어야 해요");
  } else if (f.type === "route") {
    need(list(f.stops, 2, 30) && f.stops.every((s) => !only(s, ["name", "sub", "state"]).length && str(s.name) && (s.sub === undefined || str(s.sub)) && STOPS.includes(s.state)), `stops는 { name, sub, state } 2~30개이고 state는 ${STOPS.join(" · ")}이에요`);
  } else {
    need(list(f.cols, 2, 3) && f.cols.every(str), "cols는 견줄 이름 2~3개예요");
    need(list(f.rows, 1, 8) && f.rows.every((r) => !only(r, ["name", "cells"]).length && str(r.name) && Array.isArray(r.cells) && r.cells.length === f.cols?.length && r.cells.every(str)), "rows는 { name, cells } 1~8개이고, cells 개수가 cols와 같아야 해요");
  }
  return bad;
}

/** 한 기사의 그림에서 잘못된 점. readMap은 바탕 지도를 읽는 함수(scripts/maps.mjs). 없으면 지도 이름은 안 봐요. date = 그날 뉴스의 날짜 */
export function badFigs(i, readMap, date) {
  if (i.figs === undefined) return [];
  if (i.cat === "용어") return ["figs는 뉴스에만 넣어요"];
  if (!list(i.figs, 1, 4)) return ["figs는 그림 1~4개의 목록이에요"];
  const paras = typeof i.body === "string" ? parasOf(i.body).length : 0;
  return i.figs.flatMap((f, n) => [...check(f, paras, readMap), ...(date && typeof f?.asof === "string" && f.asof > date ? [`asof가 뉴스 날짜보다 뒤예요: ${f.asof}`] : [])].map((m) => `그림 ${n + 1}: ${m}`));
}
