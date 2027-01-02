// 이동 기록. 아이폰의 화면 밀기(뒤로 · 앞으로)는 브라우저 기록을 따라가서, 화면이 바뀔 때마다 기록을 하나씩 쌓아요.
// 덮어쓰면(replaceState) 닫은 기사가 "앞으로"에 남아서 엉뚱한 화면 위로 다시 나와요
/** k: 기록 하나의 이름 · n: 몇 번째 · prev: 바로 앞 기록 · list: 앱 안에서 돌아갈 곳이 있음 · ask: 확인 창 (ui/overlay.tsx) */
export interface Mark { k: string; n: number; prev?: string; list?: boolean; ask?: boolean }

const name = () => Math.random().toString(36).slice(2, 10);
/** 가장 멀리 간 번호 */
let top = 0;

/** 지금 기록. 이름이 없으면(처음 열었거나 주소를 직접 바꿈) 붙여요 */
export function here(): Mark {
  const s = history.state as Partial<Mark> | null;
  if (s?.k) { top = Math.max(top, s.n || 0); return s as Mark; }
  const m: Mark = { ...s, k: name(), n: s ? 0 : top };
  try { history.replaceState(m, ""); } catch { /* 못 적어도 화면은 그대로예요 */ }
  return m;
}
/** 확인 창이 열린 채 새로고침했으면 그 표시를 지워요 (창은 이미 없어요) */
export function dropAsk() {
  const m = here();
  if (m.ask) try { history.replaceState({ ...m, ask: false }, ""); } catch { /* 괜찮아요 */ }
}
/** 주소를 하나 쌓아요. 앞으로 갈 기록은 이때 지워져요 */
export function pushMark(hash: string) {
  const { k, n } = here();
  try { history.pushState({ k: name(), n: n + 1, prev: k, list: true } satisfies Mark, "", `#${hash}`); top = n + 1; } catch { /* 주소를 못 바꿔도 화면은 열려요 */ }
}
/** 주소만 바꿔요 */
export const setHash = (hash: string) => { try { history.replaceState(here(), "", `#${hash}`); } catch { /* 주소를 못 바꿔도 괜찮아요 */ } };
/** 앞으로 갈 곳이 있는지 (있으면 화면 오른쪽 끝은 아이폰의 "앞으로 가기" 몫) */
export const hasNext = () => here().n < top;
