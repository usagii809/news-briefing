import { describe, expect, it } from "vitest";
import { lineAt, scrollFor } from "./rail";

describe("오른쪽 끝 표시", () => {
  it("고른 자리로 옮기면 그 자리가 읽는 줄에 와요 (끝 화면에서도)", () => {
    for (const top of [500, 3000, 7200, 7600, 8100]) expect(lineAt(scrollFor(top, 7500, 800), 7500, 800)).toBeCloseTo(top, 5);
  });
  it("문서 밖으로는 안 나가요", () => {
    expect(scrollFor(0, 7500, 800)).toBe(0);
    expect(scrollFor(99999, 7500, 800)).toBe(7500);
  });
  it("내릴수록 읽는 줄도 늘 내려가요", () => {
    let last = -1;
    for (let y = 0; y <= 7500; y += 50) { const l = lineAt(y, 7500, 800); expect(l).toBeGreaterThan(last); last = l; }
  });
});
