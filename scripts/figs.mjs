// 기사 속 그림(figs)의 모양 검사. 그리는 건 src/ui/Figure.tsx, 형식 설명은 docs/figures.md
// 화면이 깨지거나 뜻이 틀린 그림이 올라가지 않게, 올리기 전과 배포할 때 똑같이 봐요
export const FIGS = ["bars", "cols", "line", "slope", "share", "change", "timeline", "flow", "route", "table"];
const str = (v) => typeof v === "string" && v.trim() !== "";
const num = (v) => typeof v === "number" && Number.isFinite(v);
const list = (v, min, max) => Array.isArray(v) && v.length >= min && v.length <= max;
const COMMON = ["type", "title", "note", "desc", "source", "after"];
/** 종류마다 쓰는 칸 */
const KEYS = {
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

function check(f, paras) {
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
  if (f.type === "bars" || f.type === "cols") {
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
    const step = (s) => !only(s, ["title", "sub", "now"]).length && str(s.title) && (s.sub === undefined || str(s.sub)) && (s.now === undefined || typeof s.now === "boolean");
    need(f.steps === undefined || (list(f.steps, 1, 8) && f.steps.every(step)), "steps는 { title, sub, now } 1~8개예요");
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

/** 한 기사의 그림에서 잘못된 점 */
export function badFigs(i) {
  if (i.figs === undefined) return [];
  if (i.cat === "용어") return ["figs는 뉴스에만 넣어요"];
  if (!list(i.figs, 1, 4)) return ["figs는 그림 1~4개의 목록이에요"];
  const paras = parasOf(i.body || "").length;
  return i.figs.flatMap((f, n) => check(f, paras).map((m) => `그림 ${n + 1}: ${m}`));
}
