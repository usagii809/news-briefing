import { useState } from "react";
import { briefOf, kid, label } from "../lib/brief";
import { isRead, useMine } from "../lib/store";
import type { Item } from "../lib/types";

/** 기사 화면 주소. 가족에게 보내면 그 기사가 바로 열려요 */
export const hrefOf = (date: string, i: Item) => `#${date}/${kid(date, i)}`;

/** 목록의 기사 한 줄. 누르면 기사 화면으로 들어가요 */
export function Card({ date, item: i, onOpen, showCat, showDate }: { date: string; item: Item; onOpen: (date: string, i: Item) => void; showCat?: boolean; showDate?: boolean }) {
  const mine = useMine();
  return (
    <a
      className={`it${isRead(mine, date, i) ? " read" : ""}`}
      href={hrefOf(date, i)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // PC에서 새 탭으로 열기
        e.preventDefault();
        onOpen(date, i);
      }}
    >
      <h3>{i.title}</h3>
      <p>{briefOf(i)}</p>
      <div className="meta">
        {showCat && <b>{i.cat}</b>}
        {showDate && <span>{label(date)}</span>}
        {i.source && <span>{i.source}</span>}
        {i.unverified && <span>일부 확인 안 됨</span>}
      </div>
    </a>
  );
}

/** 펼쳐둔 용어. 다른 화면에 갔다 와도 그대로 펼쳐져 있게 화면 밖에 둬요 (날짜를 바꾸면 App이 비워요) */
export const opened = new Set<string>();

/** 용어 하나. 짧아서 그 자리에서 펼쳐요 */
export function TermCard({ date, item: i }: { date: string; item: Item }) {
  const id = kid(date, i);
  const [open, setOpen] = useState(() => opened.has(id));
  return (
    <details
      id={`a-${id}`}
      open={open}
      onToggle={(e) => {
        const now = e.currentTarget.open;
        setOpen(now);
        if (now) opened.add(id); else opened.delete(id);
      }}
    >
      <summary><h3>{i.title}</h3></summary>
      {open && (
        <div className="full">
          <p>{i.body}</p>
          {i.why && <p className="why"><b>어디에 쓰이나</b>{i.why}</p>}
          {/^https:\/\//.test(i.url || "") && <div className="act"><a href={i.url} target="_blank" rel="noopener noreferrer">원문 보기</a></div>}
        </div>
      )}
    </details>
  );
}
