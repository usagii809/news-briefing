// 아래 알림 한 줄(toast)과 가운데 창(sheet). 어느 화면에서든 함수로 불러요
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

/** act: 닫기 옆에 두는 버튼 하나 · back: 제목 위 되돌아가는 버튼 (이름은 돌아갈 곳) */
interface Act { name: string; run: () => void }
interface Shown { toast: string; sheet: { title: string; body: ReactNode; act?: Act; back?: Act } | null }
let shown: Shown = { toast: "", sheet: null };
const subs = new Set<() => void>();
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const set = (s: Partial<Shown>) => { shown = { ...shown, ...s }; subs.forEach((f) => f()); };

let timer = 0;
export function toast(text: string) {
  set({ toast: text });
  clearTimeout(timer);
  timer = window.setTimeout(() => set({ toast: "" }), 3000);
}
export const openSheet = (title: string, body: ReactNode, act?: Act, back?: Act) => set({ sheet: { title, body, act, back } });
export const closeSheet = () => set({ sheet: null });
export const sheetOpen = () => !!shown.sheet;
export const useSheetOpen = () => useSyncExternalStore(subscribe, sheetOpen);

export function Overlay() {
  const s = useSyncExternalStore(subscribe, () => shown);
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    // 그냥 열면 첫 버튼에 초점이 가서, 닫기가 골라진 것처럼 보이고 긴 창은 아래부터 열려요
    // 창 안에서 다른 용어로 바뀔 때도 맨 위부터 보여줘요
    if (s.sheet) { if (!d.open) d.showModal(); d.querySelector("h2")?.focus({ preventScroll: true }); d.scrollTop = 0; }
    if (!s.sheet && d.open) d.close();
  }, [s.sheet]);
  return (
    <>
      <dialog ref={dlg} aria-labelledby="dt" onClose={closeSheet} onClick={(e) => { if (e.target === dlg.current) closeSheet(); }}>
        {s.sheet && <>{s.sheet.back && <button className="back" aria-label={`${s.sheet.back.name} 설명으로 돌아가기`} onClick={s.sheet.back.run}>{s.sheet.back.name}</button>}<h2 id="dt" tabIndex={-1}>{s.sheet.title}</h2>{s.sheet.body}<div className="act"><button onClick={closeSheet}>닫기</button>{s.sheet.act && <button className="yes" onClick={s.sheet.act.run}>{s.sheet.act.name}</button>}</div></>}
      </dialog>
      <div id="toast" role="status" hidden={!s.toast}>{s.toast}</div>
    </>
  );
}
