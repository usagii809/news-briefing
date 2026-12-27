import { useMemo, useRef } from "react";
import { SORTS, countIn, fieldsOf, sortOf, sortTerms } from "../lib/brief";
import { setSort, useMine } from "../lib/store";
import type { Term } from "../lib/types";
import { TermCard } from "../ui/Card";
import { ChipRow } from "../ui/ChipRow";

/** 기간: 0은 전체 */
const SPANS = [[0, "전체 기간"], [100, "최근 100일"], [30, "최근 30일"]] as const;

/** 용어집에서 보고 있는 것. 다른 화면에 갔다 와도 그대로예요 */
export interface TermsAt { q: string; known: boolean; field: string; span: number }

export function Terms({ list, today, at, onAt }: { list: Term[]; today: string; at: TermsAt; onAt: (at: TermsAt) => void }) {
  const mine = useMine(), w = at.q.trim().toLowerCase();
  const isKnown = (t: Term) => mine.known.includes(t.name);
  const side = list.filter((t) => isKnown(t) === at.known), knownN = list.filter(isKnown).length;
  const fields = useMemo(() => fieldsOf(list, mine.order), [list, mine.order]);
  // 분야를 바꾸면 그 목록의 처음부터 (내려가 있을 때만 올려요)
  const top = useRef<HTMLDivElement>(null);
  const pick = (field: string) => {
    onAt({ ...at, field });
    const y = top.current!.getBoundingClientRect().top + scrollY;
    if (scrollY > y) scrollTo(0, y);
  };
  // 검색하면 분야나 아는지와 상관없이 전체에서 찾아요
  const rows = w
    ? list.filter((t) => [t.title, t.body, t.say, t.hanja, ...(t.aka || [])].join(" ").toLowerCase().includes(w))
    : side.filter((t) => (!at.field || t.fields?.includes(at.field)) && (!at.span || countIn(t, at.span, today) > 0));
  // 급상승 순은 최근 7일로 견주니까 옆의 숫자도 7일 것을 보여줘요. 검색할 땐 기간을 안 봐요
  const span = w ? 0 : at.span, week = mine.sort === "rise";
  const found = sortTerms(rows, mine.sort, (t) => countIn(t, span, today));
  const num = (t: Term) => { const n = countIn(t, week ? 7 : span, today); return n ? week ? `최근 7일 ${n.toLocaleString()}건` : `기사 ${n.toLocaleString()}` : undefined; };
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
          <div className="pick">
            <label><span>{SORTS.find(([k]) => k === mine.sort)![1]}</span><select aria-label="정렬" value={mine.sort} onChange={(e) => { setSort(sortOf(e.target.value)); e.target.blur(); }}>{SORTS.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
            <label><span>{SPANS.find(([k]) => k === at.span)![1]}</span><select aria-label="기간" value={at.span} onChange={(e) => { onAt({ ...at, span: Number(e.target.value) }); e.target.blur(); }}>{SPANS.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
          </div>
        </>
      )}
      <div style={{ marginTop: w ? 14 : 4 }}>
        {found.map((t) => <TermCard key={t.name} date={t.date} item={t} count={num(t)} />)}
        {!found.length && <p className="msg">{w ? "맞는 용어가 없어요." : !list.length ? "아직 모인 용어가 없어요." : at.known ? "아직 아는 용어가 없어요. 뜻을 볼 때 ‘알아요’를 누르면 여기로 옮겨져요." : at.span ? "이 기간에 나온 용어가 없어요." : "여기 용어는 모두 알고 있어요."}</p>}
      </div>
    </div>
  );
}
