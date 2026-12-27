import { useState } from "react";
import { briefOf, fullTitle, kid, label, termName } from "../lib/brief";
import { marksOf } from "../lib/fig";
import { isRead, toggleKnown, useMine } from "../lib/store";
import type { Item } from "../lib/types";
import { toast } from "./overlay";
import { TermBody } from "./term";

/** 기사 화면 주소. 가족에게 보내면 그 기사가 바로 열려요 */
export const hrefOf = (date: string, i: { title: string }) => `#${date}/${kid(date, i)}`;

/** 제목 앞 작은 아이콘. 글자(이모티콘)는 휴대폰마다 모양이 달라서 선으로 직접 그려요 */
function Marks({ figs }: { figs: Item["figs"] }) {
  const { chart, picture } = marksOf(figs);
  return (
    <>
      {chart && <svg className="mark" viewBox="0 0 20 20" role="img" aria-label="도표 있음"><path d="M2.5 17.5h15M5 14.5V10M10 14.5V3M15 14.5V7" /></svg>}
      {picture && <svg className="mark" viewBox="0 0 20 20" role="img" aria-label="그림 있음"><rect x="2" y="3" width="16" height="14" rx="2.5" /><path d="m2.5 14.5 4.5-4.5 3.5 3.5 2.5-2.5 4.5 4" /><circle cx="13.2" cy="7" r="1" /></svg>}
    </>
  );
}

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
      <h3><Marks figs={i.figs} />{i.title}</h3>
      <p>{briefOf(i)}</p>
      <div className="meta">
        {showCat && <b>{i.cat}</b>}
        {showDate && <span>{label(date)}</span>}
        {i.source && <span>{i.source}</span>}
        {i.unverified && <span>일부 확인 안 됨</span>}
        {!!i.updates?.length && <b>달라진 내용 있음</b>}
      </div>
    </a>
  );
}

/** 펼쳐둔 용어. 다른 화면에 갔다 와도 그대로 펼쳐져 있게 화면 밖에 둬요 (날짜를 바꾸면 App이 비워요) */
export const opened = new Set<string>();

/** 용어 하나. 짧아서 그 자리에서 펼쳐요. count: 이름 옆에 보여줄 기사 수 */
export function TermCard({ date, item: i, count }: { date: string; item: Item; count?: string }) {
  const id = kid(date, i), name = termName(i.title), known = useMine().known.includes(name);
  const [open, setOpen] = useState(() => opened.has(id));
  const know = () => {
    toast(!toggleKnown(name) ? "이 기기에 저장하지 못했어요." : known ? `‘${name}’ 용어를 배울 용어로 되돌렸어요.` : `‘${name}’ 용어를 아는 용어로 옮겼어요.`);
  };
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
      <summary><h3>{open ? fullTitle(i) : i.title}{count && <small className="num">{count}</small>}</h3></summary>
      {open && (
        <div className="full">
          <TermBody item={i} name={name}>
            <button className={known ? undefined : "yes"} onClick={know}>{known ? "되돌리기" : "알아요"}</button>
            {/^https:\/\//.test(i.url || "") && <a href={i.url} target="_blank" rel="noopener noreferrer">원문 보기</a>}
          </TermBody>
        </div>
      )}
    </details>
  );
}
