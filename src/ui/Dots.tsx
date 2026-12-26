// 휴대폰 화면 오른쪽 끝의 점. 분야마다 하나씩, 지금 읽는 분야만 길쭉해요 (넓은 화면은 옆 목록이 대신해요)
import { useEffect, useState } from "react";
import { placeOf, type Section } from "./Side";

export function Dots({ sections }: { sections: Section[] }) {
  const [at, setAt] = useState(0);
  const ids = sections.map((s) => s.id).join("|");
  useEffect(() => {
    let frame = 0;
    const look = () => { const k = placeOf(ids.split("|")); if (k >= 0) setAt(k); };
    const f = () => { frame ||= requestAnimationFrame(() => { frame = 0; look(); }); };
    look();
    addEventListener("scroll", f, { passive: true });
    // 분야를 접거나 펼치면 스크롤 없이도 자리가 바뀌어요
    const size = new ResizeObserver(f);
    size.observe(document.body);
    return () => { removeEventListener("scroll", f); size.disconnect(); cancelAnimationFrame(frame); };
  }, [ids]);
  if (sections.length < 2) return null;
  return <div id="dots" aria-hidden="true">{sections.map((s, k) => <i key={s.id} className={k === at ? "on" : undefined} />)}</div>;
}
