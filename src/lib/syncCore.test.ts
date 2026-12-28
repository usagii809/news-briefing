import { describe, expect, it } from "vitest";
import { clean, withRead, type Mine } from "./store";
import { diff, keysOf, merge, writesOf, type Dirty, type RemoteDoc, type Write } from "./syncCore";

const base = clean(null);
const scrap = (title: string) => ({ date: "2026-12-28", at: "x", item: { cat: "AI", title, body: "나", figs: [{ type: "table", title: "표", source: "s", after: 1, cols: ["a"], rows: [{ name: "b", cells: ["c"] }] }] } }) as Mine["saved"][string];
/** 가짜 서버: 문서마다 합치기 */
class Server {
  docs = new Map<string, Record<string, unknown>>();
  put(ws: Write[]) {
    for (const w of ws) {
      const d = { ...this.docs.get(w.id) };
      for (const [f, v] of Object.entries(w.add || {})) d[f] = [...new Set([...((d[f] as string[]) || []), ...v])];
      for (const [f, v] of Object.entries(w.del || {})) d[f] = ((d[f] as string[]) || []).filter((x) => !v.includes(x));
      this.docs.set(w.id, { ...d, ...w.set });
    }
  }
  all(): RemoteDoc[] { return [...this.docs].map(([id, data]) => ({ id, data })); }
}
class Device {
  dirty: Dirty = {};
  constructor(private s: Server, public m: Mine = base) {}
  link() { this.dirty = Object.fromEntries(keysOf(this.m).map((k) => [k, 1])); this.sync(); }
  set(p: Partial<Mine>) { const n = { ...this.m, ...p }; for (const k of diff(this.m, n)) this.dirty[k] = 2; this.m = n; }
  sync() { this.s.put(writesOf(Object.keys(this.dirty), this.m)); this.dirty = {}; this.m = merge(this.m, this.s.all(), this.dirty); }
}
const pair = (a: Partial<Mine> = {}, b: Partial<Mine> = {}) => {
  const s = new Server(), x = new Device(s, { ...base, ...a }), y = new Device(s, { ...base, ...b });
  x.link(); y.link(); x.sync();
  return [x, y, s] as const;
};

describe("기기끼리 맞추기", () => {
  it("처음 로그인하면 두 기기의 기록이 합쳐져요", () => {
    const [a, b] = pair({ read: { "2026-12-28": ["1"] }, saved: { s1: scrap("가") }, known: ["패치"] }, { read: { "2026-12-28": ["2"], "2026-12-27": ["3"] }, saved: { s2: scrap("나") }, hide: ["코인"] });
    for (const d of [a, b]) {
      expect(d.m.read["2026-12-28"].sort()).toEqual(["1", "2"]);
      expect(d.m.read["2026-12-27"]).toEqual(["3"]);
      expect(d.m.saved).toEqual({ s1: scrap("가"), s2: scrap("나") });
      expect([d.m.known, d.m.hide]).toEqual([["패치"], ["코인"]]);
    }
  });
  it("한쪽에서 뺀 것은 다른 쪽에서도 빠져요", () => {
    const [a, b] = pair({ saved: { s1: scrap("가") }, known: ["패치", "VPN"], hide: ["코인"], order: ["보안"] });
    a.set({ saved: {}, known: ["VPN"], hide: [], order: [] }); a.sync(); b.sync();
    expect([b.m.saved, b.m.known, b.m.hide, b.m.order]).toEqual([{}, ["VPN"], [], []]);
  });
  it("인터넷 없이 양쪽에서 바꿔도 둘 다 남아요", () => {
    const [a, b] = pair({ known: ["패치"] });
    a.set({ known: ["패치", "VPN"] }); b.set({ known: ["SSRF"] });
    a.sync(); b.sync(); a.sync();
    expect(a.m.known.slice().sort()).toEqual(["SSRF", "VPN"]);
    expect(b.m.known.slice().sort()).toEqual(["SSRF", "VPN"]);
  });
  it("아직 못 올린 것은 서버 것이 덮지 않아요", () => {
    const m = { ...base, saved: { s1: scrap("가") }, known: ["VPN"], order: ["AI"] };
    const got = merge(m, [{ id: "saved-s1", data: { gone: true } }, { id: "saved-s2", data: { json: JSON.stringify(scrap("나")) } }, { id: "marks", data: { known: ["패치"], order: ["보안"] } }], { "saved:s1": 1, "saved:s2": 1, "known:VPN": 1, "known:패치": 1, "order:": 1 });
    expect(got).toBe(m);
  });
  it("글자 크기 · 날씨 지역 · 정렬 · 접은 분야는 기기마다 따로예요", () => {
    expect(diff(base, { ...base, size: 19, city: "부산", sort: "rise", folded: ["AI"] })).toEqual([]);
    const [a, b] = pair({ size: 19, city: "부산" });
    expect([a.m.size, a.m.city, b.m.size, b.m.city]).toEqual([19, "부산", 16, "서울"]);
  });
  it("90일이 지나 지워진 읽음은 바뀐 것으로 안 봐요", () => {
    let m = base;
    for (let k = 0; k < 90; k++) m = withRead(m, new Date(Date.UTC(2026, 0, 1 + k)).toISOString().slice(0, 10), ["x"]);
    expect(diff(m, withRead(m, "2026-12-28", ["y"]))).toEqual(["read:2026-12-28:y"]);
  });
  it("옛 이름으로 올라간 용어도 이어지고, 빼면 옛 이름까지 빠져요", () => {
    const [a, b, s] = pair();
    s.put([{ id: "marks", add: { known: ["환각"] } }]); a.sync();
    expect(a.m.known).toEqual(["할루시네이션"]);
    a.set({ known: [] }); a.sync(); b.sync();
    expect([a.m.known, b.m.known]).toEqual([[], []]);
  });
  it("모양이 틀린 문서는 건너뛰고, 달라진 게 없으면 그대로 돌려줘요", () => {
    const m = { ...base, saved: { s1: scrap("가") } };
    expect(merge(m, [{ id: "saved-s1", data: { json: "{깨짐" } }, { id: "saved-s3", data: { json: "null" } }, { id: "read-2026-12-28", data: { ids: "x" } }, { id: "모름", data: {} }], {}).saved).toEqual(m.saved);
    expect(merge(m, [{ id: "saved-s1", data: { json: JSON.stringify(scrap("가")) } }], {})).toBe(m);
  });
});
