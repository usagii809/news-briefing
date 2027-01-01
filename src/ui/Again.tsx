// 새로고침 (날씨 · 지표). 왼쪽은 마지막으로 받은 시각. 금방 끝나도 눌린 걸 알 수 있게 적어도 0.6초는 돌아요
import { useEffect, useRef, useState } from "react";
import { clock, dayOf } from "../lib/brief";

export function Again({ at, failed, load }: { at: number; failed: boolean; load: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false), on = useRef(true);
  useEffect(() => { on.current = true; return () => { on.current = false; }; }, []);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    await Promise.all([load(), new Promise((r) => setTimeout(r, 600))]);
    if (on.current) setBusy(false);
  };
  // 오늘 것이면 시각만, 아니면 날짜도
  const t = new Date(at), time = `${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")}`;
  return (
    <div className="again">
      <span role="status">{busy ? "받는 중" : failed ? "새로 받지 못했어요" : `${dayOf(t) === dayOf(new Date()) ? time : clock(t.toISOString())} 업데이트`}</span>
      <button onClick={() => void go()} aria-label="새로고침" aria-disabled={busy} className={busy ? "busy" : undefined}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.6M20 3.8v4.8h-4.8" /></svg>
      </button>
    </div>
  );
}
