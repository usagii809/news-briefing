// 아래 알림 한 줄(toast)과 가운데 창(sheet). 어느 화면에서든 함수로 불러요
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

/** act: 닫기 옆에 두는 버튼 하나 */
interface Act { name: string; run: () => void }
interface Shown { toast: string; sheet: { title: string; body: ReactNode; act?: Act } | null }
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
export const openSheet = (title: string, body: ReactNode, act?: Act) => set({ sheet: { title, body, act } });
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
    if (s.sheet && !d.open) { d.showModal(); d.querySelector("h2")?.focus({ preventScroll: true }); d.scrollTop = 0; }
    if (!s.sheet && d.open) d.close();
  }, [s.sheet]);
  return (
    <>
      <dialog ref={dlg} aria-labelledby="dt" onClose={closeSheet} onClick={(e) => { if (e.target === dlg.current) closeSheet(); }}>
        {s.sheet && <><h2 id="dt" tabIndex={-1}>{s.sheet.title}</h2>{s.sheet.body}<div className="act"><button onClick={closeSheet}>닫기</button>{s.sheet.act && <button className="yes" onClick={s.sheet.act.run}>{s.sheet.act.name}</button>}</div></>}
      </dialog>
      <div id="toast" role="status" hidden={!s.toast}>{s.toast}</div>
    </>
  );
}
