// 넓은 화면 오른쪽의 분야별 기사 목록
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { kid } from "../lib/brief";
import { getMine, toggleFold } from "../lib/store";
import type { Item } from "../lib/types";

/** cat은 접어둘 때 쓰는 분야 이름. 없으면 접을 수 없어요 (꼭 볼 소식) */
export interface Section { id: string; name: string; items: Item[]; cat?: string }
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

/** 지금 읽는 분야가 몇 번째인지. 기사 화면에 가려져 있으면 -1 */
export function placeOf(ids: string[]): number {
  const g = ids.map((id) => document.getElementById(id));
  if (!g[0]?.offsetParent) return -1;
  if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 4) return g.length - 1;
  let k = 0;
  g.forEach((x, n) => { if (x && x.getBoundingClientRect().top <= innerHeight * 0.3) k = n; });
  return k;
}

export function Side({ date, sections, onAll, onOpen }: { date: string; sections: Section[]; onAll: (() => void) | null; onOpen: (date: string, i: Item) => void }) {
  const nav = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<string | null>(null);

  // 읽는 위치의 분야를 색으로 표시하고, 목록이 스크롤을 한 템포 늦게 따라오게 해요
  useEffect(() => {
    let off = 0, last = 0, top: number | null = null, spring = 0, frame = 0;
    const spy = () => {
      const g = [...(nav.current?.querySelectorAll<HTMLElement>("[data-s]") || [])];
      if (!g.length) return;
      const k = placeOf(g.map((x) => x.dataset.s!));
      if (k >= 0) g.forEach((x, n) => x.classList.toggle("on", n === k));
    };
    const back = (now: number) => {
      const n = nav.current;
      off *= Math.exp(-Math.min(now - last, 50) / 225);
      last = now;
      if (n && Math.abs(off) > 0.4) { n.style.transform = `translateY(${off.toFixed(2)}px)`; spring = requestAnimationFrame(back); }
      else { off = 0; spring = 0; if (n) n.style.transform = ""; }
    };
    const trail = () => {
      const n = nav.current;
      if (!n?.offsetParent) { top = null; return; }
      const y = n.offsetTop, dy = top === null ? 0 : y - top;
      top = y;
      if (!dy || calm()) return;
      off = Math.max(-150, Math.min(150, off - dy));
      n.style.transform = `translateY(${off.toFixed(2)}px)`;
      if (!spring) { last = performance.now(); spring = requestAnimationFrame(back); }
    };
    const onScroll = () => { frame ||= requestAnimationFrame(() => { frame = 0; trail(); spy(); }); };
    trail(); spy();
    addEventListener("scroll", onScroll, { passive: true });
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); cancelAnimationFrame(spring); };
  }, [sections]);

  const jump = (i: Item) => {
    if (i.cat !== "용어") { onOpen(date, i); return; }
    if (getMine().folded.includes(i.cat)) flushSync(() => { toggleFold(i.cat); }); // 접어둔 용어면 먼저 펼쳐요
    const d = document.getElementById(`a-${kid(date, i)}`) as HTMLDetailsElement | null;
    if (!d) return;
    d.open = true;
    d.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
  };
  return (
    <nav id="side" ref={nav} aria-label="분야별 기사">
      {onAll && <button className="sec" onClick={onAll}>전체 보기</button>}
      {sections.map((s) => (
        <div key={s.id} data-s={s.id}>
          <button className="sec" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>{s.name}<small>{s.items.length}</small></button>
          <ul hidden={open !== s.id}>
            {s.items.map((i) => <li key={i.title}><button onClick={() => jump(i)}>{i.cat === "용어" ? i.title.split("(")[0] : i.title}</button></li>)}
          </ul>
        </div>
      ))}
    </nav>
  );
}
