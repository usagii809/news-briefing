// 새 버전을 받는 동안 화면 가운데에 띄우는 카드. 받는 일은 lib/version.ts가 해요
import { useEffect, useReducer } from "react";
import { stopUpdating, useUpdating } from "../lib/version";
import { useSheetOpen } from "./overlay";

/** busy: 글자를 쓰는 중이거나 창 · 기사가 열려 있는지. 받는 도중에 그렇게 되면 카드를 닫고 새로고침도 안 해요 */
export function Updating({ busy }: { busy: () => boolean }) {
  const on = useUpdating();
  const [, look] = useReducer((n: number) => n + 1, 0);
  useSheetOpen(); // 창이 열리면 다시 봐요
  useEffect(() => {
    if (!on) return;
    document.addEventListener("focusin", look);
    return () => document.removeEventListener("focusin", look);
  }, [on]);
  const stop = on && busy();
  useEffect(() => { if (stop) stopUpdating(); }, [stop]);
  if (!on || stop) return null;
  return (
    <div className="upd">
      <div role="status"><img src="./favicon.svg" alt="" /><p>업데이트 중이에요</p></div>
    </div>
  );
}
