import { describe, expect, it } from "vitest";
import { swipeOf } from "./swipe";

const m = { x0: 200, y0: 300, x1: 100, y1: 310, ms: 200, width: 390 };
describe("옆으로 밀기", () => {
  it("왼쪽 · 오른쪽", () => { expect([swipeOf(m), swipeOf({ ...m, x1: 300 })]).toEqual(["left", "right"]); });
  it("세로로 내리기 · 짧게 · 천천히는 아니에요", () => {
    expect([swipeOf({ ...m, y1: 400 }), swipeOf({ ...m, x1: 150 }), swipeOf({ ...m, ms: 900 })]).toEqual([null, null, null]);
  });
  it("양 끝은 아이폰의 뒤로 가기 몫이에요", () => { expect([swipeOf({ ...m, x0: 10, x1: 200 }), swipeOf({ ...m, x0: 380 })]).toEqual([null, null]); });
  it("앞으로 갈 곳이 없으면 오른쪽 끝에서 밀어도 돼요", () => { expect([swipeOf({ ...m, x0: 380 }, false), swipeOf({ ...m, x0: 10, x1: 200 }, false)]).toEqual(["left", null]); });
});
