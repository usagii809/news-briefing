import { beforeEach, describe, expect, it, vi } from "vitest";
import { leaveOldDay, stampDay } from "./newDay";

let state: unknown, url: string;
beforeEach(() => {
  state = null; url = "/news-briefing/#2026-12-28/abc";
  vi.stubGlobal("location", { pathname: "/news-briefing/", search: "" });
  vi.stubGlobal("history", { get state() { return state; }, replaceState: (s: unknown, _t: string, u?: string) => { state = s; if (u) url = u; } });
});
const d28 = new Date(2026, 11, 28, 23, 0), d29 = new Date(2026, 11, 29, 8, 50);

describe("날짜가 바뀌면 첫 화면", () => {
  it("어제 가린 화면은 첫 화면으로", () => {
    stampDay(d28);
    expect(leaveOldDay(d29)).toBe(true);
    expect(url).toBe("/news-briefing/");
  });
  it("같은 날이면 읽던 화면 그대로", () => {
    stampDay(d29);
    expect(leaveOldDay(d29)).toBe(false);
    expect(url).toContain("abc");
  });
  it("받은 링크로 새로 연 것은 그대로", () => {
    expect(leaveOldDay(d29)).toBe(false);
    expect(url).toContain("abc");
  });
});
