import { useMemo, useState } from "react";
import { DAY, briefOf, kid, label, linkTerms, type Key } from "../lib/brief";
import { isRead, markRead, toggleSaved, useMine } from "../lib/store";
import type { Item, Term } from "../lib/types";
import { askHide } from "./hide";
import { openSheet, toast } from "./overlay";

/** 펼쳐둔 기사. 다른 탭에 갔다 와도 그대로 펼쳐져 있게 화면 밖에 둬요 (날짜를 바꾸면 App이 비워요) */
export const opened = new Set<string>();
let warned = false;
/** 읽음을 적지 못하는 화면이면 한 번만 알려줘요 */
export const noteRead = (date: string, items: Item[]) => {
  if (!markRead(date, items) && !warned) { warned = true; toast("이 화면에서는 읽음과 스크랩 기록이 남지 않아요."); }
};

const showTerm = (t: Term) => openSheet(t.title, (
  <><p>{t.body}</p>{t.why && <p className="why"><b>어디에 쓰이나</b>{t.why}</p>}</>
));

/** 기사(또는 용어) 한 건. 누르면 펼쳐지고 읽음이 돼요 */
export function Card({ date, item: i, keys, showCat, showDate }: { date: string; item: Item; keys?: Key[]; showCat?: boolean; showDate?: boolean }) {
  const mine = useMine();
  const id = kid(date, i), isTerm = i.cat === "용어";
  const [open, setOpen] = useState(() => opened.has(id));
  const body = useMemo(() => (open && !isTerm ? linkTerms(i.body, keys || []) : [i.body]), [open, isTerm, i.body, keys]);
  const saved = !!mine.saved[id];
  const save = () => {
    const { on, ok } = toggleSaved(date, i);
    toast(!ok ? "이 기기에 저장하지 못했어요." : on ? "스크랩했어요." : "스크랩을 취소했어요.");
  };
  return (
    <details
      id={`a-${id}`}
      className={`it${!isTerm && isRead(mine, date, i) ? " read" : ""}`}
      open={open}
      onToggle={(e) => {
        const now = e.currentTarget.open;
        setOpen(now);
        if (now) { opened.add(id); if (!isTerm) noteRead(date, [i]); } else opened.delete(id);
      }}
    >
      <summary>
        <h3>{i.title}</h3>
        {!isTerm && <p>{briefOf(i)}</p>}
        {!isTerm && (
          <div className="meta">
            {showCat && <b>{i.cat}</b>}
            {showDate && <span>{label(date)}</span>}
            {i.source && <span>{i.source}</span>}
            {i.kind && <span>{i.kind}</span>}
            {i.unverified && <b className="warn">일부 확인 안 됨</b>}
            {DAY.test(i.published || "") && <span>{label(i.published!).replace(/ \S+요일$/, "")} 발행</span>}
          </div>
        )}
      </summary>
      {open && (
        <div className="full">
          <p>{body.map((x, n) => (typeof x === "string" ? x : <button key={n} type="button" className="term" aria-haspopup="dialog" onClick={() => showTerm(x.term)}>{x.text}</button>))}</p>
          {i.why && <p className="why"><b>{isTerm ? "어디에 쓰이나" : "눈여겨볼 점"}</b>{i.why}</p>}
          {i.unverified && <p className="unv"><b>확인되지 않은 점</b>{i.unverified}</p>}
          {(i.url || !isTerm) && (
            <div className="act">
              {/^https:\/\//.test(i.url || "") && <a href={i.url} target="_blank" rel="noopener noreferrer">원문 보기</a>}
              {!isTerm && <button aria-pressed={saved} onClick={save}>{saved ? "스크랩함" : "스크랩"}</button>}
              {!isTerm && <button onClick={() => askHide(i)}>이 주제 숨기기</button>}
            </div>
          )}
        </div>
      )}
    </details>
  );
}
