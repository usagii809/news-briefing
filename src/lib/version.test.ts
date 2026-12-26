import { afterEach, describe, expect, it, vi } from "vitest";
import { CHANGELOG } from "./changelog";
import { APP_VERSION, isNewer, isUpdating, stopUpdating, UPDATE_TIMEOUT, updateToLatest } from "./version";

describe("새 버전인지", () => {
  const mine = { version: "v0.9.38", builtAt: 1000 };
  it("번호가 다르고 더 늦게 만든 것만 새 버전이에요", () => {
    expect(isNewer({ version: "v0.9.39", builtAt: 2000 }, mine)).toBe(true);
    expect(isNewer({ version: "v0.9.38", builtAt: 2000 }, mine)).toBe(false); // 같은 번호
    expect(isNewer({ version: "v0.9.37", builtAt: 500 }, mine)).toBe(false); // 더 옛날 것 (CDN 캐시)
    expect(isNewer(null, mine)).toBe(false);
  });
});

describe("업데이트 내역 (changelog.ts)", () => {
  it("번호 · 날짜 모양이 같고, 최신이 맨 위이고, package.json보다 앞서지 않아요", () => {
    for (const r of CHANGELOG) {
      expect(r.version).toMatch(/^v\d+\.\d+\.\d+$/);
      expect(r.date).toMatch(/^\d{1,2}\/\d{1,2}$/);
    }
    const num = (v: string) => v.replace("v", "").split(".").reduce((n, x) => n * 1000 + Number(x), 0);
    const all = CHANGELOG.map((r) => num(r.version));
    expect(all).toEqual([...all].sort((a, b) => b - a));
    expect(num(APP_VERSION)).toBeGreaterThanOrEqual(all[0]);
  });
});

describe("새 버전 받기 (updateToLatest)", () => {
  afterEach(() => { stopUpdating(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  /** 서비스 워커 · 새로고침 흉내 */
  function fake(getRegistration: () => Promise<unknown>) {
    const reload = vi.fn(), saved = new Map<string, string>();
    vi.stubGlobal("navigator", { serviceWorker: { getRegistration } });
    vi.stubGlobal("location", { reload });
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) });
    return { reload, updated: () => saved.has("news-briefing:justUpdated") };
  }
  /** 받는 중인 서비스 워커. to()로 다음 단계로 보내요 */
  function worker(state: string) {
    let step = () => {};
    const sw = { state, postMessage: vi.fn(), addEventListener: (_: string, f: () => void) => { step = f; } };
    return { sw, to: (s: string) => { sw.state = s; step(); } };
  }
  const reg = (sw: unknown) => () => Promise.resolve({ update: () => Promise.resolve(), installing: sw, waiting: null });
  const free = () => true;
  const tick = () => new Promise((r) => setTimeout(r));

  it("받는 동안 카드가 뜨고, 다 받으면 켠 뒤 새로고침해요", async () => {
    const w = worker("installing"), f = fake(reg(w.sw));
    const done = updateToLatest("v9.9.9", true, free);
    await tick();
    expect(isUpdating()).toBe(true);
    w.to("installed");
    expect(w.sw.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(f.reload).not.toHaveBeenCalled();
    w.to("activated");
    await done;
    expect(f.reload).toHaveBeenCalledOnce();
    expect(f.updated()).toBe(true);
  });
  it("못 받으면 새로고침 없이 카드를 닫아요", async () => {
    for (const get of [reg(worker("redundant").sw), () => Promise.reject(new Error("offline"))]) {
      const f = fake(get);
      await updateToLatest("v9.9.9", true, free);
      expect(f.reload).not.toHaveBeenCalled();
      expect(f.updated()).toBe(false);
      expect(isUpdating()).toBe(false);
    }
  });
  it("10초가 지나면 카드를 닫고, 그 뒤에 다 받아도 새로고침하지 않아요", async () => {
    vi.useFakeTimers();
    const w = worker("installing"), f = fake(reg(w.sw));
    const done = updateToLatest("v9.9.9", true, free);
    await vi.advanceTimersByTimeAsync(UPDATE_TIMEOUT - 1);
    expect(isUpdating()).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(isUpdating()).toBe(false);
    w.to("activated");
    await vi.advanceTimersByTimeAsync(0);
    expect(f.reload).not.toHaveBeenCalled();
  });
  it("쓰는 중이거나 창이 열려 있으면 받기 시작도 안 해요", async () => {
    const get = vi.fn(reg(worker("activated").sw)), f = fake(get);
    const done = updateToLatest("v9.9.9", true, () => false);
    expect(isUpdating()).toBe(false);
    await done;
    expect(get).not.toHaveBeenCalled();
    expect(f.reload).not.toHaveBeenCalled();
  });
  it("받는 도중에 쓰기 시작하면 카드를 닫고, 다 받아도 새로고침하지 않아요", async () => {
    const w = worker("installing"), f = fake(reg(w.sw));
    const done = updateToLatest("v9.9.9", true, free);
    await tick();
    stopUpdating();
    expect(isUpdating()).toBe(false);
    w.to("activated");
    await done;
    expect(f.reload).not.toHaveBeenCalled();
    expect(f.updated()).toBe(false);
  });
  it("다 받은 순간에 쓰는 중이어도 새로고침하지 않아요", async () => {
    const w = worker("installing"), f = fake(reg(w.sw));
    let writing = false;
    const done = updateToLatest("v9.9.9", true, () => !writing);
    await tick();
    writing = true;
    w.to("activated");
    await done;
    expect(f.reload).not.toHaveBeenCalled();
    expect(isUpdating()).toBe(false);
  });
});
