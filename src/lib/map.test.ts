import { describe, expect, it } from "vitest";
import { MAPS, areasOf, inside, placeOf, project } from "../../scripts/map-lib.mjs";
import { readMap } from "../../scripts/maps.mjs";
import { layout, numbers, part, shortName, stepOf, zoomBox, type MapFig } from "./map";
import type { BaseMap } from "./types";

const base = (n: string) => readMap(n) as BaseMap;
const fig = (o: object) => ({ type: "map", title: "가", source: "나", after: 1, asof: "2027-01-01", ...o }) as MapFig;
type P = [number, number];

describe("바탕 지도", () => {
  it("열다섯 장이 모두 있고, 지역 이름이 안 겹치고, 묶음은 있는 지역만 가리켜요", () => {
    expect(Object.keys(MAPS)).toHaveLength(15);
    for (const n of Object.keys(MAPS)) {
      const m = base(n), names = m.areas.map((a) => a.n);
      expect(m.name).toBe(n);
      expect(new Set(names).size, n).toBe(names.length);
      for (const g of Object.values(m.groups || {})) for (const a of g) expect(names).toContain(a);
      for (const a of m.areas) expect(a.d, `${n} ${a.n}`).toMatch(/^M/);
    }
    expect(base("서울").areas).toHaveLength(25);
    expect(base("전국").areas).toHaveLength(16);
  });
  it("도시는 제 지역 안에 있어요", () => {
    for (const [map, place, area] of [["우크라이나", "키이우", "키이우시"], ["우크라이나", "세바스토폴", "크림반도"], ["중동", "반다르아바스", "이란"], ["세계", "워싱턴 D.C.", "미국"], ["세계", "서울", "한국"], ["수도권", "판교", "성남시 분당구"], ["수도권", "인천공항", "인천 영종구"], ["전국", "서천군", "충남"], ["전국", "부산 해운대구", "부산"], ["미국", "오마하", "네브래스카주"], ["카리브해", "관타나모 기지", "쿠바"], ["동아시아", "우루무치", "중국"]]) {
      const m = base(map), a = m.areas.find((v) => v.n === area)!;
      expect(inside(a, placeOf(m, place) as P, 2), `${map} ${place}`).toBe(true);
    }
    expect(inside(base("우크라이나").areas.find((a) => a.n === "크림반도")!, project(base("우크라이나"), [45.0, 34.1]) as P)).toBe(true);
  });
});

describe("지도 자리 잡기", () => {
  it("짧은 이름", () => expect(["강남구", "중구", "성남시 분당구", "인천 부평구", "서울 전체", "과천시", "대구", "제주", "프랑스령 기아나", "포클랜드 제도", "워싱턴 D.C."].map(shortName)).toEqual(["강남", "중구", "분당", "부평", "서울", "과천", "대구", "제주", "프랑스령 기아나", "포클랜드 제도", "워싱턴 D.C."]));
  it("확대는 1~3배이고 지도 밖으로 안 나가요", () => {
    const m = base("중동");
    expect(zoomBox(m, []).k).toBe(1);
    for (const names of [["베이루트"], ["테헤란", "사나"], ["이스탄불", "무스카트"], Object.keys(m.places)]) {
      const z = zoomBox(m, names.map((n) => placeOf(m, n) as P));
      expect(z.k).toBeGreaterThanOrEqual(1); expect(z.k).toBeLessThanOrEqual(3.001);
      expect(z.x).toBeGreaterThanOrEqual(0); expect(z.x + m.w / z.k).toBeLessThanOrEqual(m.w + 1e-6); expect(z.y + m.h / z.k).toBeLessThanOrEqual(m.h + 1e-6);
    }
  });
  it("겹친 번호는 벌어지고 지도 안에 있어요", () => {
    const out = part([[50, 50], [50, 50], [52, 51], [0, 0], [319, 200]], 19, 320, 200);
    for (const [x, y] of out) { expect(x).toBeGreaterThanOrEqual(9); expect(x).toBeLessThanOrEqual(311); expect(y).toBeLessThanOrEqual(191); }
    out.forEach((a, i) => out.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(17)));
  });
  it("값이 클수록 진하고, 묶음은 이름을 한 번만 적어요", () => {
    const v = layout(base("서울"), fig({ map: "서울", rows: [{ name: "강남구", value: 1 }, { name: "중구", value: 0.1 }, { name: "노원구", value: 0 }] }), String), step = (n: string) => v.zones.find((z) => z.n === n)!.step;
    expect([step("강남구"), step("중구"), step("노원구"), step("종로구")]).toEqual([5, 1, 1, undefined]);
    const g = layout(base("수도권"), fig({ map: "수도권", keys: [{ name: "가", areas: ["서울 전체", "과천시"] }] }), String);
    expect(g.zones.filter((z) => z.key === 0)).toHaveLength(26);
    expect(g.labels.filter((l) => l.text === "서울")).toHaveLength(1);
    expect(g.labels.some((l) => l.text === "강남")).toBe(false);
  });
  it("글자끼리 겹치지 않아요", () => {
    const names = ["광화문", "서울역", "용산역", "여의도", "반포", "압구정", "잠실"];
    for (const f of [fig({ map: "서울", spots: names.map((name) => ({ name, what: "가", kind: "사고" })) }), fig({ map: "세계", keys: [{ name: "가", areas: ["칠레", "페루", "멕시코", "미국", "캐나다"] }] })]) {
      const { labels } = layout(base(f.map), f, String);
      const box = labels.map((l) => { const w = l.text.length * l.size * 0.6, x = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2; return [x, l.y - l.size / 2, x + w, l.y + l.size / 2]; });
      box.forEach((a, i) => box.slice(i + 1).forEach((b) => expect(a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]).toBe(false)));
    }
  });
  it("몇 곳만 칠했으면 작거나 지도 끝에서 잘린 나라도 이름을 모두 적고, 작은 나라를 글자로 덮지 않아요", () => {
    const areas = ["카타르", "튀르키예", "사우디아라비아", "이집트", "파키스탄"], m = base("중동");
    const v = layout(m, fig({ map: "중동", keys: [{ name: "가", areas }], spots: [{ name: "테헤란", what: "가", kind: "장소" }, { name: "호르무즈 해협", what: "가", kind: "사고" }, { name: "리야드", what: "가", kind: "공격" }] }), String);
    expect(areas.filter((n) => !v.labels.some((l) => l.text === n && l.kind === "on"))).toEqual([]);
    expect(v.labels.filter((l) => l.kind === "spot")).toHaveLength(3);
    const [qx, qy] = placeOf(m, "카타르") as P;
    for (const l of v.labels) {
      const w = l.text.length * l.size * 0.85, x = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2;
      expect(qx > x && qx < x + w && Math.abs(qy - l.y) < l.size / 2, l.text).toBe(false);
    }
    for (const n of ["카타르", "파키스탄"]) { const l = v.labels.find((t) => t.text === n)!; expect(inside(m.areas.find((a) => a.n === n)!, l.lead!.slice(2) as P, 1), n).toBe(true); }
  });
  it("확대해도 표시한 장소와 화살표는 모두 안에 있어요", () => {
    const v = layout(base("중동"), fig({ map: "중동", zoom: ["베이루트"], spots: [{ name: "베이루트", kind: "공격" }, { name: "테헤란", kind: "공격" }], moves: [{ from: "예멘", to: "베이루트", what: "가" }] }), String);
    for (const p of v.pins) expect(Math.hypot(p.x - p.tx, p.y - p.ty)).toBeLessThan(1);
    for (const g of v.moves) for (const [x, y] of g.way) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(320); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(287); }
  });
  it("지도에 못 적은 값을 알 수 있고, 묶음은 묶음 이름으로", () => {
    const all = base("유럽").areas.slice(0, 40).map((a, k) => ({ name: a.n, value: k + 1 })), v = layout(base("유럽"), fig({ map: "유럽", rows: all }), String);
    expect(v.labels.filter((l) => l.kind === "on")).toHaveLength(v.written.size);
    expect(v.written.size).toBeLessThan(40);
    const g = layout(base("수도권"), fig({ map: "수도권", rows: [{ name: "서울 전체", value: 1 }, { name: "과천시", value: 2 }] }), String);
    expect(g.zones.find((z) => z.n === "종로구")!.of).toBe("서울 전체");
  });
  it("진하기는 범례와 같아요", () => {
    expect([95, 96, 97, 98].map(stepOf([95, 96, 97, 98]))).toEqual([1, 2, 4, 5]);
    expect([-0.1, 0, 5].map(stepOf([-0.1, 0, 5]))).toEqual([1, 0, 5]);
    expect([-15, 0].map(stepOf([-15, 0]))).toEqual([5, 1]);
    expect([3, 3].map(stepOf([3, 3]))).toEqual([3, 3]);
  });
  it("확대한 수도권 지도도 빨라요", () => {
    const t = performance.now();
    layout(base("수도권"), fig({ map: "수도권", zoom: ["과천시"], keys: [{ name: "가", areas: ["서울 전체"] }] }), String);
    expect(performance.now() - t).toBeLessThan(600);
  });
  it("설명 없는 참고 장소는 번호를 안 써요", () => expect(numbers([{ name: "가", kind: "장소" }, { name: "나", kind: "공격" }, { name: "다", kind: "장소", what: "라" }])).toEqual([0, 1, 2]));
  it("묶음 이름", () => { expect(areasOf(base("수도권"), "서울 전체")).toHaveLength(25); expect(areasOf(base("수도권"), "toString")).toBeNull(); });
});
