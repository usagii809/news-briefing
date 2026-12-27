import { describe, expect, it } from "vitest";
import { startAt, upward } from "./upward";

const run = (from: number, ...ys: number[]) => ys.reduce((s, y) => upward(s, y, 5000, 800), startAt(from)).on;

describe("맨 위로 버튼", () => {
  it("내려가며 읽는 동안에는 안 보여요", () => expect(run(0, 500, 1500, 3000)).toBe(false));
  it("한 화면 넘게 내려간 뒤 올리면 보여요", () => expect(run(0, 2000, 1970)).toBe(true));
  it("조금씩 올려도 모이면 보여요", () => expect(run(0, 2000, 1990, 1980, 1970)).toBe(true));
  it("살짝 흔들린 건 세지 않아요", () => expect(run(0, 2000, 1985)).toBe(false));
  it("다시 내리면 숨어요", () => expect(run(0, 2000, 1900, 1950)).toBe(false));
  it("첫 화면에서는 숨어요", () => expect(run(0, 2000, 1900, 700)).toBe(false));
  it("맨 끝에서 튕긴 건 올린 게 아니에요", () => expect(run(4000, 5080, 5000)).toBe(false));
});
