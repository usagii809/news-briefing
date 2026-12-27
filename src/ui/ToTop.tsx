// 오른쪽 아래의 "맨 위로" 버튼. 보이는 때는 src/lib/upward.ts
import { useEffect, useState } from "react";
import { startAt, upward } from "../lib/upward";

/** off: 기사가 열려 있어요 · view: 화면이나 날짜가 바뀌면 숨긴 채 다시 시작해요 */
export function ToTop({ off, view }: { off: boolean; view: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(false);
    if (off) return;
    let s = startAt(scrollY);
    const f = () => {
      s = upward(s, scrollY, document.documentElement.scrollHeight - innerHeight, innerHeight);
      setOn(s.on);
    };
    addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, [off, view]);
  const go = () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  return (
    <button id="totop" className={on ? "on" : undefined} aria-label="맨 위로" onClick={go}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
    </button>
  );
}
