// 옆으로 밀기: 브리핑에서 왼쪽으로 밀면 지표, 지표에서 오른쪽으로 밀면 브리핑
// 왼쪽 끝은 아이폰의 뒤로 가기, 오른쪽 끝은 (갈 곳이 있을 때만) 앞으로 가기 몫이고, 스스로 옆으로 밀리는 줄이나 만져서 값을 보는 그래프에서는 안 넘겨요
import { useEffect, useRef } from "react";

/** 적어도 이만큼(px) · 이 시간(ms) 안에. EDGE: 화면 양 끝에서 비워 두는 폭 */
const FAR = 64, SOON = 700, EDGE = 28;
export interface Move { x0: number; y0: number; x1: number; y1: number; ms: number; width: number }

/** 민 방향. 세로로 내리는 중이거나 짧으면 null. next: 앞으로 갈 곳이 있어서 오른쪽 끝이 아이폰 몫인지 */
export function swipeOf({ x0, y0, x1, y1, ms, width }: Move, next = true): "left" | "right" | null {
  const dx = x1 - x0, dy = y1 - y0;
  if (x0 < EDGE || (next && x0 > width - EDGE) || ms > SOON || Math.abs(dx) < FAR || Math.abs(dx) < Math.abs(dy) * 2) return null;
  return dx < 0 ? "left" : "right";
}
/** 옆으로 미는 일을 스스로 쓰는 것들 */
const OWN = ".chips,.hours,#dots,.f-line,.mk-plot,.ord,dialog,input,select,textarea,[data-own-swipe]";

/** to: 이쪽으로 밀면 go. on이 아니면 쉬어요. next: 앞으로 갈 곳이 있는지 */
export function useSwipe(on: boolean, to: "left" | "right", go: () => void, next: () => boolean = () => true) {
  const run = useRef(go);
  useEffect(() => { run.current = go; });
  // 미는 도중에 화면이 다시 그려져도 손짓을 놓치지 않게, 할 일(go)은 따로 들고 있어요
  useEffect(() => {
    if (!on) return;
    let from: { x: number; y: number; at: number } | null = null;
    const start = (e: TouchEvent) => {
      const t = e.touches[0], own = e.target instanceof Element && e.target.closest(OWN);
      from = e.touches.length === 1 && !own && !document.querySelector("dialog[open]") ? { x: t.clientX, y: t.clientY, at: e.timeStamp } : null;
    };
    const end = (e: TouchEvent) => {
      const t = e.changedTouches[0], f = from;
      from = null;
      // 글자를 고르는 중이거나 확대해서 보는 중이면 화면을 옮기던 손짓이에요
      if (!f || !t || e.touches.length || window.getSelection()?.toString() || (window.visualViewport?.scale ?? 1) > 1.05) return;
      if (swipeOf({ x0: f.x, y0: f.y, x1: t.clientX, y1: t.clientY, ms: e.timeStamp - f.at, width: innerWidth }, next()) === to) run.current();
    };
    const stop = () => { from = null; };
    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchend", end, { passive: true });
    document.addEventListener("touchcancel", stop, { passive: true });
    return () => { document.removeEventListener("touchstart", start); document.removeEventListener("touchend", end); document.removeEventListener("touchcancel", stop); };
  }, [on, to]);
}
