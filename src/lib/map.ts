// 기사 속 지도: 바탕 지도 받기와 자리 잡기. 그리는 건 src/ui/Map.tsx
import { MAPS, areasOf, boundsOf, inside, placeOf, project } from "../../scripts/map-lib.mjs";
import { wide } from "./fig";
import type { BaseMap, Fig, Spot } from "./types";

export type MapFig = Extract<Fig, { type: "map" }>;
type P = [number, number];
const urls = import.meta.glob("../maps/*.json", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const got = new Map<string, Promise<BaseMap>>();
/** 바탕 지도는 지도가 있는 기사를 열 때만 받아요 (한 번 받으면 기기에 남아요: vite.config.ts) */
export function loadMap(name: string): Promise<BaseMap> {
  const url = Object.hasOwn(MAPS, name) ? urls[`../maps/${(MAPS as Record<string, string>)[name]}.json`] : undefined;
  if (!url) return Promise.reject(new Error(`없는 지도: ${name}`));
  if (!got.has(name)) {
    const p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<BaseMap>; });
    p.catch(() => got.delete(name));
    got.set(name, p);
  }
  return got.get(name)!;
}

export interface Label { text: string; sub?: string; x: number; y: number; size: number; kind: "on" | "off" | "sea" | "spot"; anchor: "start" | "middle" | "end"; /** 이름을 지역 밖에 적었을 때 지역까지 잇는 선 [이름 쪽 x, y, 지역 쪽 x, y] */ lead?: [number, number, number, number] }
export interface Pin { /** 0이면 설명 없는 참고 장소: 작은 점과 이름만 */ no: number; spot: Spot; x: number; y: number; /** 진짜 자리 (겹쳐서 밀려났을 때 선으로 이어요) */ tx: number; ty: number }
interface Box { x0: number; y0: number; x1: number; y1: number }
const hits = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** 지역 이름을 지도에 쓸 짧은 말로: "성남시 분당구" → "분당", "인천 부평구" → "부평", "중구" → "중구" */
export const shortName = (n: string) => {
  const last = n.replace(/ 전체$/, "").replace(/^(\S+시|서울|부산|대구|인천|대전|울산|전남광주) (?=\S+[구군]$)/, "");
  return last.length > 2 && /[시군구]$/.test(last) && !/^(대구|세종시)$/.test(last) ? last.slice(0, -1) : last;
};
/** 확대: 이름들이 다 들어가는 가장 작은 틀. 비율은 그대로, 3배까지만 (경계를 줄여 둬서 더 키우면 각져요) */
export function zoomBox(m: BaseMap, pts: P[]) {
  if (!pts.length) return { x: 0, y: 0, k: 1 };
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), pad = 1.5;
  const w = Math.max(m.w / 3, (Math.max(...xs) - Math.min(...xs)) * pad, ((Math.max(...ys) - Math.min(...ys)) * pad * m.w) / m.h), k = Math.max(1, m.w / w);
  const fit = (mid: number, size: number) => Math.max(0, Math.min(size - size / k, mid - size / k / 2));
  return { k, x: fit((Math.max(...xs) + Math.min(...xs)) / 2, m.w), y: fit((Math.max(...ys) + Math.min(...ys)) / 2, m.h) };
}
/** 겹친 번호를 벌려요. fixed인 것은 그대로 둬요 */
export function part(list: P[], gap: number, w: number, h: number, fixed: boolean[] = []): P[] {
  const out = list.map((p) => [...p] as P);
  for (let n = 0; n < 60; n++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      if (fixed[i] || fixed[j]) continue;
      let dx = out[j][0] - out[i][0], dy = out[j][1] - out[i][1], d = Math.hypot(dx, dy);
      if (d >= gap - 0.01) continue;
      if (d < 0.01) { const t = (i + j * 2) * 1.1; dx = Math.cos(t); dy = Math.sin(t); d = 1; }
      const push = (gap - Math.min(d, Math.hypot(out[j][0] - out[i][0], out[j][1] - out[i][1]))) / 2;
      out[i][0] -= (dx / d) * push; out[i][1] -= (dy / d) * push; out[j][0] += (dx / d) * push; out[j][1] += (dy / d) * push;
      moved = true;
    }
    for (const [k, p] of out.entries()) if (!fixed[k]) { p[0] = Math.max(gap / 2, Math.min(w - gap / 2, p[0])); p[1] = Math.max(gap / 2, Math.min(h - gap / 2, p[1])); }
    if (!moved) break;
  }
  return out;
}

/** 칠하는 진하기(1~5). 범례와 같게: 한쪽 부호뿐이면 가장 작은 값 ~ 가장 큰 값, 섞였으면 0에서 멀수록 진하게(0은 0) */
export function stepOf(values: number[]) {
  const size = values.map(Math.abs), hi = Math.max(0, ...size), two = values.some((v) => v < 0) && values.some((v) => v > 0), lo = two ? 0 : Math.min(hi, ...size);
  return (v: number) => (two && v === 0 ? 0 : hi === lo ? 3 : Math.min(5, 1 + Math.floor(((Math.abs(v) - lo) / (hi - lo)) * 5 + 1e-9)));
}
/** 장소 번호. 설명이 없는 참고 장소(위치를 견주려고 넣은 도시)는 0 */
export const numbers = (spots: Spot[] = []) => { let n = 0; return spots.map((s) => (s.kind === "장소" && !s.what ? 0 : ++n)); };

export function layout(m: BaseMap, f: MapFig, showValue: (v: number) => string) {
  const lib = m as never, W = m.w, H = m.h;
  const spotAt = (s: Spot) => (s.at ? project(lib, s.at) : placeOf(lib, s.name)) as P | null;
  const raw = (n: string): P | null => { const s = f.spots?.find((v) => v.name === n); return s ? spotAt(s) : (placeOf(lib, n) as P | null); };
  // 확대해도 표시한 장소와 화살표의 양 끝은 늘 보이게
  const z = f.zoom ? zoomBox(m, [...f.zoom, ...(f.spots || []).map((s) => s.name), ...(f.moves || []).flatMap((v) => [v.from, v.to])].map(raw).filter((p): p is P => !!p)) : zoomBox(m, []);
  const to = ([x, y]: P): P => [(x - z.x) * z.k, (y - z.y) * z.k], on = ([x, y]: P) => x > 2 && x < W - 2 && y > 2 && y < H - 2;

  // 칠하기: 값(rows)이거나 구분(keys)
  const fill = new Map<string, { /** 뉴스에 적은 이름 (묶음이면 묶음 이름) */ of: string; key?: number; partly?: boolean; value?: number }>();
  f.rows?.forEach((r) => (areasOf(lib, r.name) as string[] | null)?.forEach((a) => fill.set(a, { of: r.name, value: r.value })));
  f.keys?.forEach((k, key) => k.areas.forEach((n) => (areasOf(lib, n) as string[] | null)?.forEach((a) => fill.set(a, { of: n, key, partly: k.partly }))));
  const step = stepOf((f.rows || []).map((r) => r.value));
  const zones = m.areas.map((a) => {
    const v = fill.get(a.n);
    return { n: a.n, d: a.d, ...v, /** 진하기 1~5 */ step: v?.value === undefined ? undefined : step(v.value) };
  });

  // 장소 번호
  const nos = numbers(f.spots), at = (f.spots || []).map((s) => to(spotAt(s) || [-99, -99])), moved = part(at, 19, W, H, nos.map((n) => !n));
  const pins: Pin[] = (f.spots || []).map((spot, k) => ({ no: nos[k], spot, x: moved[k][0], y: moved[k][1], tx: at[k][0], ty: at[k][1] }));
  const moves = (f.moves || []).flatMap((v) => {
    const a = raw(v.from), b = raw(v.to);
    if (!a || !b) return [];
    const [x1, y1] = to(a), [x2, y2] = to(b), len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    // 살짝 휘게. 양 끝은 번호 동그라미에서 떨어지게
    const gap = Math.min(11, len / 4), bend = Math.min(26, len * 0.18), sx = x1 + ux * gap, sy = y1 + uy * gap, ex = x2 - ux * gap, ey = y2 - uy * gap;
    const cx = (sx + ex) / 2 + uy * bend, cy = (sy + ey) / 2 - ux * bend;
    return [{ d: `M${sx.toFixed(1)},${sy.toFixed(1)}Q${cx.toFixed(1)},${cy.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`, way: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((t): P => [(1 - t) ** 2 * sx + 2 * t * (1 - t) * cx + t * t * ex, (1 - t) ** 2 * sy + 2 * t * (1 - t) * cy + t * t * ey]), turn: (Math.atan2(ey - cy, ex - cx) * 180) / Math.PI, end: [ex, ey] as P }];
  });

  // 이름: 중요한 것부터 빈자리에. 겹치면 빼요 (장소는 아래 목록에 다 있어요)
  const taken: Box[] = [...pins.map((p) => { const r = p.no ? 9 : 4; return { x0: p.x - r, y0: p.y - r, x1: p.x + r, y1: p.y + r }; }), ...moves.flatMap((v) => v.way.map(([x, y]) => ({ x0: x - 4, y0: y - 4, x1: x + 4, y1: y + 4 })))], labels: Label[] = [];
  // 구분해 칠한 지역이 몇 곳뿐이면 하나하나가 기사의 내용이라, 작은 나라도 글자로 덮지 않고 이름을 꼭 적어요
  const painted = (f.keys || []).flatMap((k) => k.areas), few = painted.length <= 12;
  const small = (few ? painted : []).flatMap((n) => ((areasOf(lib, n) as string[] | null) || []).flatMap((a) => {
    const v = m.areas.find((x) => x.n === a)!, [l, t, r, b] = boundsOf(v), [x0, y0] = to([l, t]), [x1, y1] = to([r, b]);
    return Math.max(x1 - x0, y1 - y0) < 26 ? [{ of: n, x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 }] : [];
  }));
  const put = (l: Label, clear = false) => {
    const w = Math.max(wide(l.text) * l.size, l.sub ? wide(l.sub) * (l.size + 0.5) : 0) + 2, h = l.sub ? l.size * 2.3 : l.size * 1.15, x0 = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2;
    const b = { x0, y0: l.y - h / 2, x1: x0 + w, y1: l.y + h / 2 };
    if (b.x0 < 1 || b.x1 > W - 1 || b.y0 < 1 || b.y1 > H - 1 || taken.some((t) => hits(t, b)) || (clear && small.some((t) => t.of !== l.text && hits(t, b)))) return false;
    taken.push(b); labels.push(l);
    return true;
  };
  /** 지도에 이름을 적은 장소 · 값을 적은 지역 */
  const written = new Set<string>();
  for (const p of pins) {
    const text = p.spot.name, size = p.no ? 11.5 : 10.5, r = p.no ? 12 : 6;
    for (const clear of small.length ? [true, false] : [false]) if (!written.has(text)) for (const [x, y, anchor] of [[p.x + r, p.y, "start"], [p.x - r, p.y, "end"], [p.x, p.y + r + 5, "middle"], [p.x, p.y - r - 5, "middle"]] as const) if (put({ text, x, y, size, kind: "spot", anchor }, clear)) { written.add(text); break; }
  }
  const named = new Set(pins.map((p) => p.spot.name));
  // "서울 전체"나 "성남시"를 통째로 칠했으면 구마다 적지 않고 한 번만
  const done = new Set<string>();
  const mid = (n: string) => to(placeOf(lib, n) as P);
  for (const n of [...(f.keys || []).flatMap((k) => k.areas), ...(f.rows || []).map((r) => r.name)]) {
    const g = areasOf(lib, n) as string[] | null;
    if (!g) continue;
    g.forEach((a) => done.add(a));
    const v = f.rows?.find((r) => r.name === n)?.value, c = mid(n), text = shortName(n);
    if (named.has(n) || !on(c)) continue;
    const size = g.length > 5 ? 13 : f.rows && f.rows.length > 12 ? 9.5 : 11;
    // 이름이 나라를 다 덮을 만큼 작으면 아래에서 옆에 적어요
    if (small.some((t) => t.of === n && g.length === 1 && t.x1 - t.x0 < wide(text) * size * 0.7 && t.y1 - t.y0 < size * 1.8)) continue;
    for (const [dx, dy] of [[0, 0], [0, 7], [0, -7], [8, 0], [-8, 0], [8, 7], [-8, 7]]) if (put({ text, sub: v === undefined ? undefined : showValue(v), x: c[0] + dx, y: c[1] + dy, size, kind: "on", anchor: "middle" })) { written.add(n); break; }
  }
  // 작거나 지도 끝에서 잘려 제자리에 못 적은 이름은 가까운 빈자리에 적고 선으로 이어요
  for (const n of few ? painted : []) {
    const own = m.areas.filter((a) => (areasOf(lib, n) as string[] | null)?.includes(a.n));
    if (written.has(n) || named.has(n) || !own.length) continue;
    let tip = mid(n);
    if (!on(tip)) {
      const seen: P[] = [];
      for (let x = 4; x < W - 3; x += 4) for (let y = 4; y < H - 3; y += 4) if (own.some((a) => inside(a, [x / z.k + z.x, y / z.k + z.y]))) seen.push([x, y]);
      if (!seen.length) continue;
      const c = [0, 1].map((k) => seen.reduce((s, p) => s + p[k], 0) / seen.length), far = (p: P) => Math.hypot(p[0] - c[0], p[1] - c[1]);
      tip = seen.reduce((a, b) => (far(b) < far(a) ? b : a));
    }
    const text = shortName(n), size = 11, hw = (wide(text) * size) / 2 + 1, hh = size * 0.575, spots: { x: number; y: number; lead: [number, number, number, number]; len: number }[] = [];
    for (let dx = -84; dx <= 84; dx += 4) for (let dy = -60; dy <= 60; dy += 4) {
      const x = Math.max(hw + 2, Math.min(W - hw - 2, tip[0] + dx)), y = Math.max(hh + 2, Math.min(H - hh - 2, tip[1] + dy));
      const ex = Math.max(x - hw, Math.min(x + hw, tip[0])), ey = Math.max(y - hh, Math.min(y + hh, tip[1]));
      spots.push({ x, y, lead: [ex, ey, tip[0], tip[1]], len: Math.hypot(ex - tip[0], ey - tip[1]) });
    }
    spots.sort((a, b) => a.len - b.len || Math.abs(a.x - tip[0]) - Math.abs(b.x - tip[0]));
    for (const { x, y, lead, len } of spots) {
      // 작은 지역은 제 이름으로도 덮지 않고, 선은 다른 글자나 번호를 지나지 않게
      if (small.some((t) => hits(t, { x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh }))) continue;
      const way = Array.from({ length: Math.ceil(len / 2) }, (_, k): P => { const t = (k * 2) / len; return [lead[0] + (lead[2] - lead[0]) * t, lead[1] + (lead[3] - lead[1]) * t]; }).map(([a, b]) => ({ x0: a - 1, y0: b - 1, x1: a + 1, y1: b + 1 }));
      if (way.some((w) => taken.some((t) => hits(t, w)) || small.some((t) => t.of !== n && hits(t, w)))) continue;
      if (put({ text, x, y, size, kind: "on", anchor: "middle", lead: len > 2 ? lead : undefined }, true)) { taken.push(...way); written.add(n); break; }
    }
  }
  for (const s of m.seas || []) { const [x, y] = to(s.c); put({ text: s.n, x, y, size: 10.5, kind: "sea", anchor: "middle" }); }
  // 나머지 지역은 그 안에 이름이 들어갈 만큼 클 때만. 가운데가 화면 밖이거나 막혔으면, 확대한 지도에서는 보이는 곳에서 빈자리를 찾아요
  for (const a of [...m.areas, ...(m.back || [])].sort((p, q) => q.r - p.r)) {
    const text = shortName(a.n), c = to(a.c), size = 10, half = (wide(text) * size) / 2 + 1;
    if (done.has(a.n) || named.has(a.n) || labels.some((l) => l.text === text)) continue;
    if (on(c) && a.r * z.k * 2.6 >= half * 2 && a.r * z.k >= 5 && put({ text, x: c[0], y: c[1], size, kind: "off", anchor: "middle" })) continue;
    if (z.k < 1.15 || a.r * z.k < 9) continue;
    const fits = (x: number, y: number) => [[0, 0], [-half, -6], [half, -6], [-half, 6], [half, 6]].every(([dx, dy]) => inside(a, [(x + dx) / z.k + z.x, (y + dy) / z.k + z.y]));
    const grid: P[] = [];
    for (let x = half + 4; x < W - half - 4; x += 22) for (let y = 12; y < H - 10; y += 18) grid.push([x, y]);
    grid.sort((p, q) => Math.hypot(p[0] - c[0], p[1] - c[1]) - Math.hypot(q[0] - c[0], q[1] - c[1]));
    for (const [x, y] of grid) if (fits(x, y) && put({ text, x, y, size, kind: "off", anchor: "middle" })) break;
  }
  return { zoom: z, zones, pins, moves, labels, written };
}
