// 날짜가 바뀐 뒤 앱을 다시 보거나 다시 열면 오늘 브리핑 첫 화면부터.
// 가릴 때의 날짜를 history.state에 적어요. 새로고침·되살린 화면에는 남고, 받은 링크로 새로 열면 없어요
import { dayOf } from "./brief";

/** 앱을 가릴 때: 보던 날짜를 적어요 */
export function stampDay(now = new Date()) {
  try { history.replaceState({ ...history.state, seen: dayOf(now) }, ""); } catch { /* 못 적으면 보던 화면 그대로예요 */ }
}

/** 어제 이전에 보던 화면이면 주소를 첫 화면으로 되돌리고 true */
export function leaveOldDay(now = new Date()): boolean {
  try {
    const seen = (history.state as { seen?: string } | null)?.seen;
    if (!seen || seen === dayOf(now)) return false;
    history.replaceState(null, "", location.pathname + location.search);
    return true;
  } catch { return false; }
}
