// 기사 속 지도의 이름 찾기와 좌표 계산. 앱과 검사가 같이 써요 (파일을 읽지 않아서 브라우저에서도 돌아요)
/** 그림에 적는 이름 → src/maps의 파일 이름 */
export const MAPS = {
  서울: "seoul", 수도권: "capital", 전국: "korea", 한반도: "peninsula", 동아시아: "eastasia", 동남아시아: "southeastasia", 남아시아: "southasia", 중동: "mideast",
  유럽: "europe", 우크라이나: "ukraine", 아프리카: "africa", 미국: "usa", 카리브해: "caribbean", 남아메리카: "southamerica", 세계: "world"
};
export const SPOTS = ["장소", "사고", "공격"];

/** 위도 · 경도 → 지도 자리 */
export function project(m, [lat, lon]) {
  const { flat, turn, tall, k, x, y } = m.proj, rad = Math.PI / 180;
  if (flat) return [x + k * ((((lon - turn) % 360) + 540) % 360 - 180) * rad, (y - k * lat * rad) * tall];
  return [x + k * lon * rad, y - k * Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2))];
}
/** 지역 이름 → 지역 이름들. "서울 전체"나 "성남시"처럼 묶음이면 그 안의 구를 모두. 모르면 null */
export const areasOf = (m, name) => (m.areas.some((a) => a.n === name) ? [name] : Object.hasOwn(m.groups || {}, name) ? m.groups[name] : null);
/** 장소나 지역 이름의 자리. 모르면 null */
export function placeOf(m, name) {
  if (Object.hasOwn(m.places, name)) return project(m, m.places[name]);
  const a = m.areas.find((v) => v.n === name) || (m.back || []).find((v) => v.n === name);
  if (a) return a.c;
  const g = areasOf(m, name);
  if (!g) return null;
  const list = m.areas.filter((v) => g.includes(v.n));
  return [0, 1].map((k) => list.reduce((s, v) => s + v.c[k], 0) / list.length);
}
/** 경로 글자 → 점들. 작은 섬을 나타내는 원은 팔각형으로 */
const parse = (d) => d.split("M").slice(1).map((r) => {
  const c = /^([-\d.]+),([-\d.]+)a([-\d.]+)/.exec(r);
  if (!c) return r.replace("Z", "").split("L").map((p) => p.split(",").map(Number));
  const [x, y, s] = c.slice(1).map(Number);
  return Array.from({ length: 8 }, (_, k) => [x + s + s * Math.cos((k * Math.PI) / 4), y + s * Math.sin((k * Math.PI) / 4)]);
});
/** 확대한 지도에서 수천 번 물어서, 한 번 푼 경로는 기억해요 */
const parsed = new WeakMap();
const ringsOf = (area) => { let r = parsed.get(area); if (!r) parsed.set(area, (r = parse(area.d))); return r; };
/** 지역을 감싸는 네모 [왼쪽, 위, 오른쪽, 아래] */
export function boundsOf(area) {
  const p = ringsOf(area).flat(), xs = p.map((v) => v[0]), ys = p.map((v) => v[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
/** 그 자리가 지역 안인지. 바닷가 도시는 줄인 경계 바로 밖에 놓일 수 있어서 slack만큼 봐줘요 */
export function inside(area, [x, y], slack = 0) {
  let hit = false, near = Infinity;
  for (const r of ringsOf(area)) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [x1, y1] = r[i], [x2, y2] = r[j];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) hit = !hit;
    const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2 || 1)));
    near = Math.min(near, Math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1)));
  }
  return hit || near <= slack;
}
/** 비슷한 이름 몇 개 (틀리게 적었을 때 알려주려고) */
export const similar = (m, name) => {
  const key = name.replace(/[\s시군구주도]/g, "").slice(0, 2);
  return [...new Set([...m.areas.map((a) => a.n), ...Object.keys(m.groups || {}), ...Object.keys(m.places)])].filter((n) => key && n.includes(key)).slice(0, 6);
};
