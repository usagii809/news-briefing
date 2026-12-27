// 용어에 점선 긋기와 뜻 창. 기사 · 용어집 · 뜻 창 안에서 같이 써요
import { createContext, useContext, useMemo } from "react";
import { fullTitle, linkTerms, trailTo, type Bit, type Key } from "../lib/brief";
import { toggleKnown, useMine } from "../lib/store";
import type { Item, Term } from "../lib/types";
import { closeSheet, openSheet, toast } from "./overlay";

/** 용어 찾는 말 전부. App이 한 번 만들어 넣어요 */
export const Keys = createContext<Key[]>([]);

/** 용어에 점선을 그은 글. 누르면 뜻이 나와요. trail: 뜻 창 안이면 지금까지 눌러 온 용어 */
export const Text = ({ bits, trail = [] }: { bits: Bit[]; trail?: Term[] }) => (
  <>{bits.map((x, n) => (typeof x === "string" ? x : <button key={n} type="button" className="term" aria-haspopup="dialog" onClick={() => showTerm(trailTo(trail, x.term))}>{x.text}</button>))}</>
);

/** 용어 설명: 읽는 법 · 뜻 · 알아두면 좋은 점. 설명 안의 다른 용어도 눌러요 (자기 자신과 아는 용어는 빼고) */
export function TermBody({ item: t, name, trail }: { item: Item; name: string; trail?: Term[] }) {
  const keys = useContext(Keys), { known } = useMine();
  const [body, why] = useMemo(() => {
    const used = new Set([name]);
    return [linkTerms(t.body, keys, used, known, t.terms), linkTerms(t.why || "", keys, used, known, t.terms)];
  }, [t, name, keys, known]);
  return (
    <>
      {t.say && <p className="note">읽는 법: {t.say}</p>}
      <p><Text bits={body} trail={trail} /></p>
      {t.why && <p className="why"><b>알아두면 좋은 점</b><Text bits={why} trail={trail} /></p>}
    </>
  );
}

/** 뜻 창. 창을 겹치지 않고 내용만 바꿔요. trail의 마지막이 지금 용어 */
function showTerm(trail: Term[]) {
  const t = trail[trail.length - 1], before = trail.slice(0, -1), last = before[before.length - 1];
  const back = last && (() => showTerm(before));
  const know = () => {
    if (back) back(); else closeSheet();
    toast(toggleKnown(t.name) ? `‘${t.name}’ 용어를 아는 용어로 옮겼어요.` : "이 기기에 저장하지 못했어요.");
  };
  openSheet(fullTitle(t), <TermBody item={t} name={t.name} trail={trail} />, { name: "알아요", run: know }, back && { name: last.name, run: back });
}
