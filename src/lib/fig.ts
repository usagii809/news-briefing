// 그림 계산: 숫자 쓰기 · 막대 자리 · 눈금. 화면 없이 테스트할 수 있게 여기 모아요
import type { Fig, Row } from "./types";

const round = (n: number, d = 6) => Math.round(n * 10 ** d) / 10 ** d;
/** 목록 제목 앞 아이콘: 숫자나 표로 견주는 건 도표, 순서나 모양을 보여주는 건 그림 */
const PICTURES = ["timeline", "flow", "route"];
export const marksOf = (figs: Fig[] = []) => ({ chart: figs.some((f) => !PICTURES.includes(f.type)), picture: figs.some((f) => PICTURES.includes(f.type)) });
/** 이 그림에서 쓸 소수 자리: 가장 자세한 값에 맞춰요 (0.1과 0.11이면 0.10과 0.11) */
export const digits = (list: number[]) => Math.min(4, Math.max(0, ...list.map((v) => (String(round(v)).split(".")[1] || "").length)));
/** 숫자 + 단위. %처럼 기호인 단위와 "억 원" 모두 숫자에 바로 붙여요. sign이면 오른 값에 + */
export const show = (v: number, unit = "", d = 0, sign = false) =>
  `${v < 0 ? "-" : sign && v > 0 ? "+" : ""}${Math.abs(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d })}${unit}`;

/** 막대 자리(%): 0은 늘 끼워요. 막대 길이가 값의 비율과 같아야 해서 */
export function barScale(rows: Row[], extra: number[] = []) {
  const all = [0, ...rows.map((r) => r.value), ...extra], lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const at = (v: number) => round(((v - lo) / span) * 100, 3);
  return { zero: at(0), at, box: (v: number) => ({ from: Math.min(at(0), at(v)), size: round(Math.abs(at(v) - at(0)), 3) }) };
}

/** 선 그래프 눈금: 1 · 2 · 5로 끊어지는 숫자 3~5개. 추이를 보는 그림이라 0부터 시작하지 않아요 */
export function ticks(values: number[]): number[] {
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || Math.abs(hi) || 1;
  const raw = span / 3, pow = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find((m) => m * pow >= raw)! * pow;
  const out: number[] = [];
  for (let k = Math.floor(round(lo / step)); ; k++) { out.push(round(k * step)); if (k * step >= hi - step * 1e-6) break; }
  return out.length > 1 ? out : [out[0], round(out[0] + step)];
}

/** 기울기 그래프의 세로 자리(0 = 맨 위, 1 = 맨 아래). 작은 차이가 큰 역전처럼 보이지 않게, 세로 폭은 적어도 가장 큰 값의 30% */
export function slopeAt(values: number[]) {
  const lo = Math.min(...values), hi = Math.max(...values), span = Math.max(hi - lo, Math.max(...values.map(Math.abs)) * 0.3) || 1, top = (hi + lo + span) / 2;
  return (v: number) => round((top - v) / span, 4);
}
/** 글자가 겹치지 않게 벌려요. 순서는 그대로, 서로 gap 넘게, 묶음의 가운데는 제자리 */
export function spread(at: number[], gap: number): number[] {
  const groups: { ids: number[]; mid: number }[] = [];
  for (const k of at.map((_, k) => k).sort((a, b) => at[a] - at[b] || a - b)) {
    let g = { ids: [k], mid: at[k] };
    for (let p = groups[groups.length - 1]; p && g.mid - p.mid < ((g.ids.length + p.ids.length) / 2) * gap; p = groups[groups.length - 1]) {
      groups.pop();
      const ids = [...p.ids, ...g.ids];
      g = { ids, mid: ids.reduce((s, i) => s + at[i], 0) / ids.length };
    }
    groups.push(g);
  }
  const out = [...at];
  for (const g of groups) g.ids.forEach((i, n) => { out[i] = round(g.mid + (n - (g.ids.length - 1) / 2) * gap, 2); });
  return out;
}

/** 글자 폭 어림(em). 한글은 1, 영어 · 숫자 · 기호는 0.62 */
export const wide = (s: string) => [...s].reduce((n, c) => n + (/[ -~·]/.test(c) ? 0.62 : 1), 0);
/** 비교표 첫 칸의 폭(em): 이름이 낱말 가운데서 끊기지 않게. 긴 이름은 띄어 쓴 자리에서 줄을 바꿔요 */
export function nameWidth(names: string[], cols: number) {
  const max = cols > 2 ? 6.2 : 7.8;
  return round(Math.min(max, Math.max(4, ...names.map((n) => (wide(n) <= 6 ? wide(n) : Math.max(...n.split(" ").map(wide)))))) + 0.2, 2);
}

/** 전후 비교의 차이. %끼리는 %포인트. 1.5배 넘게 달라지면 두 숫자만 봐도 보여서 적지 않아요(null) */
export function gap(from: number, to: number, unit = "") {
  const [a, b] = [Math.abs(from), Math.abs(to)].sort((x, y) => x - y);
  if (from * to < 0 || b >= a * 1.5 && b > 0) return null;
  return { diff: round(to - from), unit: unit === "%" ? "%포인트" : unit };
}
/** 차이 글자가 두 숫자 사이(화살표 위)에 들어가는지. 가장 좁은 폰(320)의 카드 안쪽 252px 기준 */
export const between = (from: string, to: string, diff: string) => (wide(from) + wide(to)) * 18 + wide(diff) * 13 + 20 <= 252;
