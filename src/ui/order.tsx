// 설정의 분야 순서: 오른쪽 손잡이를 끌어 옮겨요. 키보드는 손잡이에서 위아래 화살표
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { MOVABLE, moved, orderOf } from "../lib/brief";
import { setOrder, useMine } from "../lib/store";
import { ask, toast } from "./overlay";

/** 줄 높이. index.css의 .ord li와 같아야 해요 */
const ROW = 48;

export function OrderList() {
  const mine = useMine(), list = orderOf(mine.order).filter((c) => MOVABLE.includes(c)), last = list.length - 1;
  const start = useRef(0);
  const [drag, setDrag] = useState<{ k: number; dy: number } | null>(null);
  const to = drag ? Math.min(last, Math.max(0, drag.k + Math.round(drag.dy / ROW))) : 0;

  const save = (next: string[]) => { if (!setOrder(next)) toast("이 기기에 저장하지 못했어요. 앱을 닫으면 처음 순서로 돌아가요."); };
  const reset = () => ask({ title: "분야 순서를 초기화할까요?", note: "직접 옮긴 순서가 사라지고 처음 순서로 돌아가요.", yes: "초기화", danger: true, run: () => save(MOVABLE) });
  const down = (e: PointerEvent, k: number) => {
    if (e.button || drag) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = e.clientY;
    setDrag({ k, dy: 0 });
  };
  const move = (e: PointerEvent, k: number) => {
    // 목록 밖으로는 안 나가요
    if (drag?.k === k) setDrag({ k, dy: Math.min((last - k) * ROW, Math.max(-k * ROW, e.clientY - start.current)) });
  };
  const drop = (k: number) => {
    if (drag?.k !== k) return;
    if (to !== k) save(moved(list, k, to));
    setDrag(null);
  };
  const key = (e: KeyboardEvent<HTMLButtonElement>, k: number) => {
    const next = k + (e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0);
    if (next === k || drag) return;
    e.preventDefault();
    if (next < 0 || next > last) return;
    const b = e.currentTarget;
    flushSync(() => save(moved(list, k, next)));
    b.focus(); // 줄이 옮겨지면 초점이 풀릴 수 있어요
  };
  /** 끄는 줄은 손가락을 따라가고, 지나친 줄은 한 칸씩 비켜요 */
  const shift = (k: number) => (!drag ? 0 : k === drag.k ? drag.dy : k > drag.k && k <= to ? -ROW : k < drag.k && k >= to ? ROW : 0);

  return (
    <section className="set">
      <h2>분야 순서</h2>
      <p className="note">손잡이를 끌어서 옮겨요. 꼭 볼 소식은 늘 맨 위예요.</p>
      <ol className={drag ? "ord held" : "ord"}>
        {list.map((c, k) => (
          <li key={c} className={drag?.k === k ? "up" : undefined} style={drag ? { transform: `translateY(${shift(k)}px)` } : undefined}>
            {c}
            <button
              aria-label={`${c} 옮기기, ${list.length}개 중 ${k + 1}번째. 위아래 화살표 키로도 옮겨요`}
              onPointerDown={(e) => down(e, k)}
              onPointerMove={(e) => move(e, k)}
              onPointerUp={() => drop(k)}
              onPointerCancel={() => { if (drag?.k === k) setDrag(null); }}
              onKeyDown={(e) => key(e, k)}
            />
          </li>
        ))}
      </ol>
      {mine.order.length > 0 && <div className="chips"><button onClick={reset}>초기화</button></div>}
    </section>
  );
}
