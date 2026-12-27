// 오른쪽 아래의 "맨 위로" 버튼. 조금만 내려가도 보여요
import { useEffect, useState } from "react";

/** 이만큼 내려가면 보여요 (px) */
const FROM = 120;

export function ToTop() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = () => setOn(scrollY > FROM);
    f();
    addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, []);
  const go = () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  return (
    <button id="totop" className={on ? "on" : undefined} aria-label="맨 위로" onClick={go}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
    </button>
  );
}
