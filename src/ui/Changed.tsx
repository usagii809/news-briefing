// 브리핑의 "달라진 내용" 칸: 가장 최근에 확인한 하루치만, 바뀐 내용을 바로 읽을 수 있게 짧게
import { useContext, useState } from "react";
import { hidden, kid, label } from "../lib/brief";
import { useMine } from "../lib/store";
import type { Changes } from "../lib/types";
import { OpenSeen } from "./term";

/** 한 번에 보여주는 기사 수. 많은 날에도 브리핑을 밀어내지 않게 */
const MAX = 5;
const short = (date: string) => label(date).replace(/ \S+요일$/, "");

export function Changed({ on, list }: Changes) {
  const open = useContext(OpenSeen), { hide } = useMine(), [all, setAll] = useState(false);
  const show = list.filter((c) => !hidden({ cat: "", body: "", title: c.title }, hide));
  if (!show.length) return null;
  return (
    <section className="chg" aria-label="달라진 내용">
      <h2>달라진 내용<small>{short(on)} 확인 · {show.length}건</small></h2>
      {(all ? show : show.slice(0, MAX)).map((c) => (
        <a key={`${c.date}/${c.title}`} href={`#${c.date}/${kid(c.date, c)}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); open(c); }}>
          <b>{c.title}</b>
          {c.notes.map((n) => <span key={n.text}>{n.text} ({n.source})</span>)}
          <small>{short(c.date)} 기사</small>
        </a>
      ))}
      {!all && show.length > MAX && <button className="rest" onClick={() => setAll(true)}>{show.length - MAX}건 더 보기</button>}
    </section>
  );
}
