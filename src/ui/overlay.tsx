// 아래 알림 한 줄(toast)과 가운데 창(sheet). 어느 화면에서든 함수로 불러요
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

/** tap: 읽기만 하는 창. 버튼 · 링크가 아닌 곳을 누르면 닫혀요
 * act: 내용 끝에 두는 버튼 하나 · back: 제목 위 되돌아가는 버튼 (이름은 돌아갈 곳) */
interface Act { name: string; run: () => void }
interface Shown { toast: string; sheet: { title: string; body: ReactNode; act?: Act; back?: Act; tap?: boolean; ask?: boolean } | null }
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
export const openSheet = (title: string, body: ReactNode, act?: Act, back?: Act, tap?: boolean) => set({ sheet: { title, body, act, back, tap } });
export const closeSheet = () => set({ sheet: null });

/** 지우기 · 수정 · 덮어쓰기 전에 묻는 확인 창. note: 무엇이 달라지는지 한 줄
 * 취소 · ✕ · 창 바깥 · 뒤로 가기는 모두 취소예요. danger: 버튼을 빨갛게 */
export function ask(o: { title: string; note: string; yes: string; danger?: boolean; run: () => void }) {
  set({ sheet: { title: o.title, ask: true, body: (
    <>
      <p>{o.note}</p>
      <div className="act">
        <button onClick={closeSheet}>취소</button>
        <button className={o.danger ? "danger" : "yes"} onClick={() => { closeSheet(); o.run(); }}>{o.yes}</button>
      </div>
    </>
  ) } });
}

export function Overlay() {
  const s = useSyncExternalStore(subscribe, () => shown);
  const dlg = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // 뒤 화면 잠금: 내용 칸 말고 다른 곳(제목 · 창 바깥)을 끌거나, 내용이 짧아 스크롤할 게 없으면 끌기를 막아요
  // 아이폰은 이럴 때 뒤 화면을 대신 끌어요. 나머지는 index.css의 html:has(dialog[open])와 overscroll-behavior가 맡아요
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const hold = (e: TouchEvent) => {
      const b = body.current;
      const scrolls = !!b && b.contains(e.target as Node) && b.scrollHeight > b.clientHeight;
      if (!scrolls && e.touches.length === 1 && e.cancelable) e.preventDefault();
    };
    d.addEventListener("touchmove", hold, { passive: false });
    return () => d.removeEventListener("touchmove", hold);
  }, []);
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    // 그냥 열면 첫 버튼에 초점이 가서, 닫기가 골라진 것처럼 보이고 긴 창은 아래부터 열려요
    // 창 안에서 다른 용어로 바뀔 때도 맨 위부터 보여줘요
    if (s.sheet) { if (!d.open) d.showModal(); d.querySelector("h2")?.focus({ preventScroll: true }); if (body.current) body.current.scrollTop = 0; }
    if (!s.sheet && d.open) d.close();
  }, [s.sheet]);
  // 확인 창은 뒤로 가기로도 닫히게 주소 기록을 하나 쌓고, 다른 방법으로 닫으면 도로 빼요
  useEffect(() => {
    if (!s.sheet?.ask) return;
    try { history.pushState({ ...history.state, ask: true }, ""); } catch { return; }
    addEventListener("popstate", closeSheet);
    return () => {
      removeEventListener("popstate", closeSheet);
      if ((history.state as { ask?: boolean } | null)?.ask) history.back();
    };
  }, [s.sheet]);
  return (
    <>
      <dialog ref={dlg} aria-labelledby="dt" onClose={closeSheet} onClick={(e) => {
        // 글을 골라 복사하는 중이면 닫지 않아요
        const plain = s.sheet?.tap && !(e.target as Element).closest("button,a,input,label,.term") && !window.getSelection()?.toString();
        if (e.target === dlg.current || plain) closeSheet();
      }}>
        {s.sheet && <>
          <div className="head">
            <div>
              {s.sheet.back && <button className="back" aria-label={`${s.sheet.back.name} 설명으로 돌아가기`} onClick={s.sheet.back.run}>{s.sheet.back.name}</button>}
              <h2 id="dt" tabIndex={-1}>{s.sheet.title}</h2>
            </div>
            <button className="x" aria-label="닫기" onClick={closeSheet} />
          </div>
          <div className="body" ref={body}>
            {s.sheet.body}
            {s.sheet.act && <div className="act"><button className="yes" onClick={s.sheet.act.run}>{s.sheet.act.name}</button></div>}
          </div>
        </>}
      </dialog>
      <div id="toast" role="status" hidden={!s.toast}>{s.toast}</div>
    </>
  );
}
