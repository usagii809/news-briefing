// 휴대폰 오른쪽 끝 표시(src/ui/Dots.tsx)의 계산. 테스트는 rail.test.ts
//
// 읽는 줄: 화면 위쪽 76px. 그대로면 맨 끝 기사들은 줄까지 못 올라오니까, 마지막 한 화면 동안은 줄이 아래로 내려가요

const EDGE = 76; // 분야 버튼 줄(64px) + 카드 사이 12px

/** 지금 읽는 줄이 문서 어디쯤인지 (y = 스크롤 위치, max = 끝까지 내린 위치, h = 화면 높이) */
export function lineAt(y: number, max: number, h: number): number {
  const near = Math.min(1, Math.max(0, 1 - (max - y) / h));
  return y + EDGE + near * (h - 2 * EDGE);
}

/** 문서 위치 top이 읽는 줄에 오는 스크롤 위치 (lineAt을 거꾸로) */
export function scrollFor(top: number, max: number, h: number): number {
  let y = top - EDGE;
  if (max - y < h) {
    const c = (h - 2 * EDGE) / h;
    y = (top - EDGE - (h - 2 * EDGE) + max * c) / (1 + c);
  }
  return Math.min(max, Math.max(0, y));
}
