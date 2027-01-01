// 바탕 지도 만들기: 공개 경계 데이터 → src/maps/*.json. 경계가 바뀌었을 때만 돌려요 (평소 빌드에서는 안 써요)
// 자료와 도구는 레포에 안 넣어요. 받는 법은 docs/maps.md
//   node scripts/make-maps.mjs 자료폴더
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { KOREA_PLACES, WORLD_NAMES, WORLD_PLACES, US_PLACES, UKRAINE } from "./map-names.mjs";

const SRC = resolve(process.argv[2] || "."), OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "maps");
const need = createRequire(join(SRC, "package.json"));
const load = async (n) => import(pathToFileURL(need.resolve(n)).href);
const { geoArea, geoCentroid, geoMercator, geoEquirectangular, geoPath, geoContains } = await load("d3-geo");
const { geoProject } = await load("d3-geo-projection");
const { topology } = await load("topojson-server");
const { feature } = await load("topojson-client");
const { presimplify, simplify, filter, filterWeight } = await load("topojson-simplify");
const polylabel = (await load("polylabel")).default;
const read = (f) => JSON.parse(readFileSync(join(SRC, f), "utf8")).features;

const r1 = (n) => Math.round(n * 10) / 10;
const polys = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
/** d3는 바깥 고리가 시계 방향이어야 해요. 아니면 지구 나머지를 칠해요 */
const wind = (f) => {
  const list = polys(f.geometry).map((p) => p.map((ring, k) => {
    const a = geoArea({ type: "Polygon", coordinates: [ring] });
    return (a > 2 * Math.PI) === (k === 0) ? [...ring].reverse() : ring;
  }));
  return { ...f, geometry: { type: "MultiPolygon", coordinates: list } };
};

// ── 나라 ──
const countries = read("ne_10m_admin_0_countries_kor.geojson").map(wind).flatMap((f) => {
  const p = f.properties, name = Object.hasOwn(WORLD_NAMES, p.ADM0_A3) ? WORLD_NAMES[p.ADM0_A3] : p.NAME_KO;
  return name ? [{ type: "Feature", geometry: f.geometry, properties: { n: name, a3: p.ADM0_A3 } }] : [];
});
const admin1 = read("ne_10m_admin_1_states_provinces.geojson");
const cities = read("ne_10m_populated_places.geojson");
/** 이름이 같은 조각은 한 나라로 (관타나모 기지 → 쿠바 등) */
const merge = (list) => {
  const by = new Map();
  for (const f of list) {
    const g = by.get(f.properties.n);
    if (g) g.geometry.coordinates.push(...polys(f.geometry)); else by.set(f.properties.n, { ...f, geometry: { type: "MultiPolygon", coordinates: [...polys(f.geometry)] } });
  }
  return [...by.values()];
};
const world = merge(countries);
const ukraine = merge(admin1.filter((f) => UKRAINE[f.properties.name] && (f.properties.adm0_a3 === "UKR" || /^(Crimea|Sevastopol)$/.test(f.properties.name))).map(wind).map((f) => ({ type: "Feature", geometry: f.geometry, properties: { n: UKRAINE[f.properties.name] } })));
const states = admin1.filter((f) => f.properties.adm0_a3 === "USA").map(wind).map((f) => ({ type: "Feature", geometry: f.geometry, properties: { n: f.properties.name === "District of Columbia" ? "워싱턴 D.C." : f.properties.name_ko.replace(/ ?주$/, "") + "주" } }));

// ── 우리나라 ──
const short = { 서울특별시: "서울", 부산광역시: "부산", 대구광역시: "대구", 인천광역시: "인천", 전남광주통합특별시: "전남광주", 대전광역시: "대전", 울산광역시: "울산", 세종특별자치시: "세종", 경기도: "경기", 강원특별자치도: "강원", 충청북도: "충북", 충청남도: "충남", 경상북도: "경북", 경상남도: "경남", 제주특별자치도: "제주", 전북특별자치도: "전북" };
const gu = (s) => s.replace(/^(.+시)(.+구)$/, "$1 $2");
const sgg = read("sgg.json").map(wind).map((f) => ({ type: "Feature", geometry: f.geometry, properties: { do: short[f.properties.sidonm], g: gu(f.properties.sggnm) } }));
const sido = read("sido.json").map(wind).map((f) => ({ type: "Feature", geometry: f.geometry, properties: { n: short[f.properties.sidonm] } }));
if (sgg.length !== 256 || sido.length !== 16 || sgg.some((f) => !f.properties.do)) throw new Error(`시군구 ${sgg.length} · 시도 ${sido.length}: 행정구역이 바뀌었어요. 이름표를 확인해요`);
const named = (list, name) => list.map((f) => ({ ...f, properties: { n: name(f.properties) } }));
const seoul = named(sgg.filter((f) => f.properties.do === "서울"), (p) => p.g);
const capital = named(sgg.filter((f) => ["서울", "경기", "인천"].includes(f.properties.do)), (p) => (p.do === "인천" ? `인천 ${p.g}` : p.g));
/** 묶음 이름: "서울 전체", "성남시"처럼 적으면 그 안의 구를 모두 */
const groups = (list) => {
  const out = {};
  for (const f of list) {
    const { do: d, g } = f.properties, n = d === "인천" ? `인천 ${g}` : g;
    (out[`${d} 전체`] ??= []).push(n);
    const c = /^(.+시) .+구$/.exec(g);
    if (c) (out[c[1]] ??= []).push(n);
  }
  return out;
};

/** 가장 큰 조각에서 이름 넣을 자리와 여유 반지름 */
function spot(g) {
  const big = polys(g).map((p) => ({ p, a: Math.abs(p[0].reduce((s, [x, y], k, r) => { const [u, v] = r[(k + 1) % r.length]; return s + x * v - u * y; }, 0)) })).sort((a, b) => b.a - a.a)[0];
  const at = polylabel(big.p, 0.5);
  return { at: [r1(at[0]), r1(at[1])], r: r1(at.distance), a: big.a / 2 };
}
const pathOf = (g) => geoPath(null).digits(1)(g) || "";

function make(file, name, o) {
  const W = 320, proj = o.flat ? geoEquirectangular().rotate([-o.turn, 0]) : geoMercator();
  const [[x0, y0], [x1, y1]] = o.box; // [서, 남], [동, 북]
  const edge = { type: "MultiPoint", coordinates: o.flat ? [[o.turn - 179.9, y0], [o.turn + 179.9, y1]] : [[x0, y0], [x1, y1], [x0, y1], [x1, y0]] };
  proj.fitWidth(W, edge);
  const top = proj([o.flat ? o.turn : x0, y1])[1], tall = o.flat ? 1.3 : 1, H = Math.round((proj([o.flat ? o.turn : x0, y0])[1] - top) * tall);
  const [tx, ty] = proj.translate();
  proj.translate([tx, ty - top]).clipExtent([[-4, -4], [W + 4, H / tall + 4]]);
  // 세계 지도는 위아래로 조금 늘려요 (그대로면 납작해서)
  const put = (ll) => { const p = proj(ll); return [p[0], p[1] * tall]; };
  const cut = (list) => list.map((f) => geoProject(f, proj)).filter((f) => f?.geometry && f.geometry.coordinates.length)
    .map((f) => (tall === 1 ? f : { ...f, geometry: { type: "MultiPolygon", coordinates: polys(f.geometry).map((p) => p.map((r) => r.map(([x, y]) => [x, y * tall]))) } }));
  const main = cut(o.areas), back = o.back ? cut(o.back) : [];
  // 이웃한 경계를 한 선으로 줄여서 사이가 벌어지지 않게
  let t = presimplify(topology({ main: { type: "FeatureCollection", features: main }, back: { type: "FeatureCollection", features: back } }, 1e5));
  t = filter(simplify(t, o.tol ?? 0.3), filterWeight(t, o.isle ?? 0.5));
  const areas = feature(t, t.objects.main).features.filter((f) => f.geometry?.coordinates?.length).map((f) => {
    const s = spot(f.geometry), at = o.labels?.[f.properties.n];
    return { n: f.properties.n, d: pathOf(f.geometry), c: at ? put(at).map(r1) : s.at, r: s.r };
  });
  // 줄이다 사라진 작은 곳(섬나라 등)은 점으로 남겨요
  for (const f of main) if (!areas.some((a) => a.n === f.properties.n)) { const s = spot(f.geometry), [x, y] = s.at; areas.push({ n: f.properties.n, d: `M${r1(x - 1)},${y}a1,1 0 1,0 2,0a1,1 0 1,0 -2,0Z`, c: s.at, r: 0 }); }
  // 독도처럼 줄이면 사라지는 섬은 점을 찍어요
  for (const [n, [lat, lon]] of Object.entries(o.dots || {})) { const [x, y] = put([lon, lat]), a = areas.find((v) => v.n === n); a.d += `M${r1(x - 1.2)},${r1(y)}a1.2,1.2 0 1,0 2.4,0a1.2,1.2 0 1,0 -2.4,0Z`; }
  const inBox = ([lon, lat]) => { const p = put([lon, lat]); return p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H; };
  const places = Object.fromEntries(Object.entries(o.places || {}).filter(([, [lat, lon]]) => inBox([lon, lat])).map(([n, [lat, lon]]) => [n, [Math.round(lat * 1e3) / 1e3, Math.round(lon * 1e3) / 1e3]]));
  const bg = back.length ? feature(t, t.objects.back).features.filter((f) => f.geometry?.coordinates?.length) : [];
  const out = {
    name, w: W, h: H,
    // 위도 · 경도 → 지도 자리 (src/lib/map.ts의 project)
    proj: { flat: !!o.flat, turn: o.turn || 0, tall, k: proj.scale(), x: proj.translate()[0], y: proj.translate()[1] },
    by: o.by, areas,
    ...(bg.length ? { back: bg.map((f) => ({ n: f.properties.n, d: pathOf(f.geometry), ...(({ at, r }) => ({ c: at, r }))(spot(f.geometry)) })) } : {}),
    ...(o.groups ? { groups: o.groups } : {}), places,
    ...(o.seas ? { seas: Object.entries(o.seas).map(([n, [lat, lon]]) => ({ n, c: put([lon, lat]).map(r1) })) } : {})
  };
  const text = JSON.stringify(out);
  writeFileSync(join(OUT, `${file}.json`), text + "\n");
  console.log(`${name.padEnd(8)} ${W}×${H} 지역 ${areas.length} 장소 ${Object.keys(places).length} ${(text.length / 1024).toFixed(0)}KB`);
}

/** 도시: 자료의 크기 등급(낮을수록 큰 도시)으로 고르고, 손으로 적은 곳을 더해요 */
const town = (p) => Object.hasOwn(WORLD_PLACES.rename, p.NAME) ? WORLD_PLACES.rename[p.NAME] : (["CHN", "JPN", "TWN", "PRK"].includes(p.ADM0_A3) ? p.NAME_KO?.replace(/(직할|특별|광역)?시$/, "") : p.NAME_KO?.replace(/ 시$/, ""));
const towns = (rank, only) => {
  const out = {};
  for (const f of cities) {
    const p = f.properties, [lon, lat] = f.geometry.coordinates, n = town(p);
    if (!n || p.ADM0_A3 === "KOR" || n.includes("(") || (only && !only.includes(p.ADM0_A3)) || p.SCALERANK > rank || (out[n] && out[n][2] <= p.SCALERANK)) continue;
    out[n] = [lat, lon, p.SCALERANK];
  }
  return { ...out, ...WORLD_PLACES.more };
};
const SGIS = "통계청 SGIS, vuski/admdongkor (CC BY 4.0), 단순화", NE = "Natural Earth";
/** 전국 지도의 장소: 시군구의 가운데. 이름이 겹치면 "부산 중구"처럼 */
const local = () => {
  const out = {}, count = {};
  for (const f of sgg) count[f.properties.g] = (count[f.properties.g] || 0) + 1;
  for (const f of sgg) {
    const { do: d, g } = f.properties, big = polys(f.geometry).map((p) => ({ type: "Polygon", coordinates: p })).sort((a, b) => geoArea(b) - geoArea(a))[0];
    let [lon, lat] = geoCentroid(big);
    if (!geoContains(big, [lon, lat])) [lon, lat] = polylabel(big.coordinates, 0.001);
    const full = d === "세종" ? "세종시" : count[g] > 1 || /^(서울|부산|대구|인천|대전|울산|전남광주)$/.test(d) ? `${d} ${g}` : g;
    out[full] = [lat, lon];
  }
  return { ...out, ...KOREA_PLACES };
};
const kr = local(), inland = world.filter((f) => f.properties.n !== "한국");
const pick = (box) => Object.fromEntries(Object.entries(kr).filter(([, [la, lo]]) => lo > box[0][0] && lo < box[1][0] && la > box[0][1] && la < box[1][1]));

/** 남미 · 카리브해 · 아프리카의 프랑스와 네덜란드 땅은 본토가 아니라서 이름을 나눠요 */
const renamed = (to) => world.map((f) => { const n = { 프랑스: to, 네덜란드: "네덜란드령" }[f.properties.n]; return n ? { ...f, properties: { ...f.properties, n } } : f; });
make("seoul", "서울", { areas: seoul, back: named(sgg.filter((f) => ["경기", "인천"].includes(f.properties.do)), (p) => (p.do === "인천" ? "인천" : p.g.split(" ")[0])), box: [[126.755, 37.42], [127.195, 37.708]], tol: 0.1, by: SGIS, groups: { "서울 전체": seoul.map((f) => f.properties.n) }, places: pick([[126.755, 37.42], [127.195, 37.708]]) });
make("capital", "수도권", { areas: capital, back: [...named(sgg.filter((f) => !["서울", "경기", "인천"].includes(f.properties.do)), (p) => p.do), ...inland.filter((f) => f.properties.n === "북한")], box: [[126.1, 36.88], [127.9, 38.32]], tol: 0.25, by: SGIS, groups: groups(sgg.filter((f) => ["서울", "경기", "인천"].includes(f.properties.do))), places: pick([[126.1, 36.88], [127.9, 38.32]]) });
make("korea", "전국", { dots: { 경북: [37.241, 131.867] }, areas: sido, back: inland.filter((f) => ["북한", "일본"].includes(f.properties.n)), box: [[124.5, 33.0], [131.95, 38.75]], tol: 0.2, by: SGIS, places: kr, labels: { 경기: [127.25, 37.2], 인천: [126.45, 37.62], 전남광주: [126.95, 34.95], 충남: [126.85, 36.5], 경북: [128.75, 36.35] }, groups: { 수도권: ["서울", "경기", "인천"] }, seas: { 동해: [37.6, 130.2], 서해: [36.2, 125.1] } });
make("peninsula", "한반도", { dots: { 한국: [37.241, 131.867] }, areas: world, box: [[123.6, 32.9], [132.2, 43.1]], tol: 0.25, by: NE, places: { ...kr, ...towns(7, ["PRK"]), ...towns(5, ["CHN", "JPN", "RUS"]) }, seas: { 동해: [38.6, 130.4], 서해: [36.4, 124.7] } });
make("eastasia", "동아시아", { dots: { 한국: [37.241, 131.867] }, areas: world, box: [[73, 15], [148, 54]], by: NE, places: { ...towns(4), 서울: [37.566, 126.978], 부산: [35.18, 129.075] }, seas: { 동해: [39.6, 134.6], 동중국해: [29, 125.4], 태평양: [26, 141], 남중국해: [18.6, 115.5] } });
make("southeastasia", "동남아시아", { areas: world, box: [[91, -11.5], [142, 26]], by: NE, places: towns(4), seas: { 남중국해: [14, 114.2], 태평양: [17, 133], 인도양: [-6, 95.5] } });
make("southasia", "남아시아", { areas: world, box: [[59, 4.5], [99, 39]], by: NE, places: towns(4), seas: { 인도양: [6.3, 72], 벵골만: [14.5, 88], 아라비아해: [15.5, 65] } });
make("mideast", "중동", { areas: world, box: [[24.5, 11.5], [64, 42.5]], by: NE, places: towns(6), seas: { 지중해: [34, 28.3], 홍해: [20.6, 38.2], 아라비아해: [16.5, 60.5], 흑해: [42, 34] } });
make("europe", "유럽", { areas: world, box: [[-12, 34.5], [46, 66]], by: NE, places: towns(4), seas: { 대서양: [47, -9], 지중해: [35.8, 18.5], 북해: [56.5, 3], 흑해: [43.3, 34.5] } });
make("ukraine", "우크라이나", { areas: ukraine, back: inland.filter((f) => f.properties.n !== "우크라이나"), box: [[21.6, 43.9], [41.2, 53.2]], tol: 0.25, by: NE, groups: { "우크라이나 전체": ukraine.map((f) => f.properties.n) }, places: towns(8, ["UKR", "RUS", "BLR", "POL", "ROU", "MDA", "HUN", "SVK"]), seas: { 흑해: [44.6, 31.2], 아조우해: [46.1, 36.6] } });
make("africa", "아프리카", { areas: renamed("프랑스령"), box: [[-19, -35.5], [52.5, 38]], by: NE, places: towns(4), seas: { 대서양: [-8, -6], 인도양: [-12, 48] } });
make("usa", "미국", { areas: states, back: inland.filter((f) => f.properties.n !== "미국"), box: [[-126, 23.5], [-65.5, 50]], by: NE, places: { ...towns(4, ["USA", "CAN", "MEX"]), ...US_PLACES }, seas: { 태평양: [34, -123.2], 대서양: [33, -71.5], 멕시코만: [26, -90] } });
make("caribbean", "카리브해", { areas: renamed("프랑스령"), box: [[-98, 5.5], [-58, 31.5]], by: NE, places: towns(6), seas: { 카리브해: [15, -74.5], 대서양: [27.5, -69], 멕시코만: [25.2, -91], 태평양: [9, -92] } });
make("southamerica", "남아메리카", { areas: renamed("프랑스령 기아나"), box: [[-83, -56.5], [-33, 13.5]], by: NE, places: towns(4), seas: { 태평양: [-28, -79], 대서양: [-33, -42] } });
make("world", "세계", { areas: world.filter((f) => f.properties.n !== "남극"), flat: true, turn: 150, box: [[-180, -56], [180, 78]], tol: 0.3, isle: 0.6, by: NE, places: { ...towns(2), 서울: [37.566, 126.978] }, seas: { 태평양: [5, -170], 대서양: [30, -42], 인도양: [-22, 80] } });
if (!existsSync(OUT)) throw new Error("src/maps가 없어요");
