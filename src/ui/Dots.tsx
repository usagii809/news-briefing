// 휴대폰 화면 오른쪽 끝의 표시. 분야는 가로줄, 그 안의 기사는 점. 잡고 위아래로 움직이면 그 기사로 가요
// (넓은 화면은 옆 목록이 대신해요)
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { lineAt, scrollFor } from "../lib/rail";
import type { Section } from "./Side";

/** 화면에 나와 있는 분야와 기사를 위에서부터 (표시와 같은 순서) */
const places = (ids: string[]) => ids.flatMap((id) => {
  const s = document.getElementById(id);
  return s ? [s, ...s.querySelectorAll<HTMLElement>(".it,details")] : [];
});
/** 그 자리가 읽는 줄에 오게 옮겨요 */
export const jumpTo = (e: HTMLElement | null) => { if (e) scrollTo(0, scrollFor(topOf(e), maxY(), innerHeight)); };
const topOf = (e: HTMLElement) => e.getBoundingClientRect().top + scrollY;
const maxY = () => document.documentElement.scrollHeight - innerHeight;

/** onSec: 지금 읽는 분야가 바뀌면 알려줘요 (분야 버튼 줄이 써요) */
export function Dots({ sections, shut, onSec }: { sections: Section[]; shut: (s: Section) => boolean; onSec: (id: string) => void }) {
  const rail = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0), [held, setHeld] = useState(false);
  const ids = sections.map((s) => s.id).join("|");
  const marks = sections.flatMap((s) => [{ s, title: "" }, ...(shut(s) ? [] : s.items.map((i) => ({ s, title: i.title })))]);

  useEffect(() => {
    let frame = 0;
    const look = () => {
      const g = places(ids.split("|"));
      if (!g[0]?.offsetParent) return; // 기사 화면에 가려져 있어요
      const line = lineAt(scrollY, maxY(), innerHeight) + 2;
      let k = 0;
      g.forEach((e, n) => { if (topOf(e) <= line) k = n; });
      setAt(k);
      onSec(g[k].closest("section")!.id);
    };
    const f = () => { frame ||= requestAnimationFrame(() => { frame = 0; look(); }); };
    look();
    addEventListener("scroll", f, { passive: true });
    // 분야를 접거나 펼치면 스크롤 없이도 자리가 바뀌어요
    const size = new ResizeObserver(f);
    size.observe(document.body);
    return () => { removeEventListener("scroll", f); size.disconnect(); cancelAnimationFrame(frame); };
  }, [ids, onSec]);

  if (marks.length < 5) return null;
  const now = Math.min(at, marks.length - 1), here = marks[now];

  const move = (e: PointerEvent) => {
    const r = rail.current!.getBoundingClientRect();
    const k = Math.min(marks.length - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * marks.length)));
    const to = places(ids.split("|"))[k];
    if (k) jumpTo(to); else scrollTo(0, 0);
  };
  return (
    <div id="dots" aria-hidden="true">
      <div
        ref={rail}
        className={held ? "held" : undefined}
        style={{ height: marks.length * 10 }}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setHeld(true); move(e); }}
        onPointerMove={(e) => { if (held) move(e); }}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
      >
        {marks.map((m, k) => <i key={k} className={`${m.title ? "" : "sec"}${k === now || (!m.title && m.s === here.s) ? " on" : ""}`} />)}
        {held && <p style={{ top: `${((now + 0.5) / marks.length) * 100}%` }}><b>{here.s.name}</b>{here.title}</p>}
      </div>
    </div>
  );
}
