// "맨 위로" 버튼을 보여줄 때: 한 화면 넘게 내려간 뒤 위로 조금 올리면 보이고, 다시 내리면 숨어요

/** 이만큼 올려야 보이고 · 이만큼 내리면 숨어요 (손가락이 살짝 흔들린 건 세지 않게) */
const UP = 24, DOWN = 8;

/** y: 지금 자리 · turn: 방향이 바뀐 자리 · on: 버튼이 보이는지 */
export interface Upward { y: number; turn: number; on: boolean }
export const startAt = (y: number): Upward => ({ y, turn: y, on: false });

export function upward(was: Upward, scroll: number, max: number, screen: number): Upward {
  // 아이폰은 끝에서 튕기며 범위를 넘었다 돌아와요. 그건 올린 게 아니에요
  const y = Math.min(Math.max(0, scroll), Math.max(0, max));
  // 보이는 동안엔 가장 위였던 자리, 숨은 동안엔 가장 아래였던 자리부터 재요
  const turn = was.on ? Math.min(was.turn, y) : Math.max(was.turn, y);
  const on = y > screen && (was.on ? y - turn < DOWN : turn - y >= UP);
  return { y, turn: on === was.on ? turn : y, on };
}
