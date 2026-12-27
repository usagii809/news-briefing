import { useMemo, useRef } from "react";
import { fieldsOf } from "../lib/brief";
import { useMine } from "../lib/store";
import type { Seen, Term } from "../lib/types";
import { TermCard } from "../ui/Card";
import { ChipRow } from "../ui/ChipRow";

/** 용어집에서 보고 있는 것. 다른 화면에 갔다 와도 그대로예요 */
export interface TermsAt { q: string; known: boolean; field: string }

export function Terms({ list, at, onAt, onSeen }: { list: Term[]; at: TermsAt; onAt: (at: TermsAt) => void; onSeen: (s: Seen) => void }) {
  const mine = useMine(), w = at.q.trim().toLowerCase();
  const isKnown = (t: Term) => mine.known.includes(t.name);
  const side = list.filter((t) => isKnown(t) === at.known), knownN = list.filter(isKnown).length;
  const fields = useMemo(() => fieldsOf(list), [list]);
  // 분야를 바꾸면 그 목록의 처음부터 (내려가 있을 때만 올려요)
  const top = useRef<HTMLDivElement>(null);
  const pick = (field: string) => {
    onAt({ ...at, field });
    const y = top.current!.getBoundingClientRect().top + scrollY;
    if (scrollY > y) scrollTo(0, y);
  };
  // 검색하면 분야나 아는지와 상관없이 전체에서 찾아요
  const found = w
    ? list.filter((t) => [t.title, t.body, t.say, t.hanja, ...(t.aka || [])].join(" ").toLowerCase().includes(w))
    : side.filter((t) => !at.field || t.fields?.includes(at.field));
  return (
    <div className="first">
      <h2>용어집<small>{list.length}개</small></h2>
      <input id="tq" type="search" value={at.q} onChange={(e) => onAt({ ...at, q: e.target.value })} placeholder="용어 검색" aria-label="용어 검색" />
      {!w && (
        <>
          <div className="two">
            <button aria-pressed={!at.known} onClick={() => onAt({ ...at, known: false })}>배울 용어 {list.length - knownN}</button>
            <button aria-pressed={at.known} onClick={() => onAt({ ...at, known: true })}>아는 용어 {knownN}</button>
          </div>
          <div ref={top} />
          <ChipRow at={at.field} className="show">
            {["", ...fields].map((f) => <button key={f} aria-pressed={f === at.field} onClick={() => pick(f)}>{f || "전체"}</button>)}
          </ChipRow>
        </>
      )}
      <div style={{ marginTop: w ? 14 : 4 }}>
        {found.map((t) => <TermCard key={t.name} date={t.date} item={t} onSeen={onSeen} />)}
        {!found.length && <p className="msg">{w ? "맞는 용어가 없어요." : !list.length ? "아직 모인 용어가 없어요." : at.known ? "아직 아는 용어가 없어요. 뜻을 볼 때 ‘알아요’를 누르면 여기로 옮겨져요." : "여기 용어는 모두 알고 있어요."}</p>}
      </div>
    </div>
  );
}
