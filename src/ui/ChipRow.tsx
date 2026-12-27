// 옆으로 넘기는 버튼 줄 (브리핑의 분야 · 용어집의 분야). 넓은 화면에서는 줄을 바꿔 다 보여줘요
import { Children, useEffect, useRef, type ReactNode } from "react";

const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

/** at이 바뀌면 지금 버튼(aria-current · aria-pressed)을 가운데로 데려와요 */
export function ChipRow({ at, className = "", children }: { at: string; className?: string; children: ReactNode }) {
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const e = chips.current, on = e?.querySelector<HTMLElement>("[aria-current],[aria-pressed=true]");
    if (e && on) e.scrollTo({ left: on.offsetLeft - (e.clientWidth - on.offsetWidth) / 2, behavior: calm() ? "auto" : "smooth" });
  }, [at]);
  // 버튼이 더 숨어 있는 쪽 끝만 흐리게 하고 화살표를 보여줘요. 끝에 가까워질수록 흐린 폭이 줄어서 사라져요
  const fade = () => {
    const e = chips.current;
    if (!e) return;
    const set = (side: "l" | "r", rest: number) => {
      e.style.setProperty(`--f${side}`, `${Math.min(72, Math.max(0, rest))}px`);
      e.parentElement!.classList.toggle(`more-${side}`, rest > 8);
    };
    set("l", e.scrollLeft);
    set("r", e.scrollWidth - e.clientWidth - e.scrollLeft);
  };
  const slide = (to: 1 | -1) => {
    const e = chips.current!;
    e.scrollBy({ left: to * e.clientWidth * 0.65, behavior: calm() ? "auto" : "smooth" });
  };
  useEffect(() => {
    fade();
    const size = new ResizeObserver(fade); // 화면을 돌리거나 글꼴이 늦게 와도 맞게
    size.observe(chips.current!);
    for (const b of chips.current!.children) size.observe(b);
    return () => size.disconnect();
  }, [Children.count(children)]);
  return (
    <div className={`filt ${className}`}>
      <div className="chips" ref={chips} onScroll={fade}>{children}</div>
      <button className="slide l" tabIndex={-1} aria-hidden="true" onClick={() => slide(-1)} />
      <button className="slide r" tabIndex={-1} aria-hidden="true" onClick={() => slide(1)} />
    </div>
  );
}
