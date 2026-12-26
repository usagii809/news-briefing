import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { WD, hidden, label, matches, news, p2 } from "../lib/brief";
import { loadAll, useNews } from "../lib/newsData";
import { useMine } from "../lib/store";
import type { DayRef, Pick } from "../lib/types";
import { Card } from "../ui/Card";

/** 한 번에 그리는 검색 결과 (몇 년치가 쌓여도 느려지지 않게) */
const PAGE = 100;

export function Archive({ q, onQ, go, onOpen }: { q: string; onQ: (q: string) => void; go: (d: string) => void; onOpen: (p: Pick, list: Pick[]) => void }) {
  const word = useDeferredValue(q.trim().toLowerCase());
  return (
    <>
      <input id="q" type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder="지난 뉴스 전체 검색" aria-label="지난 뉴스 전체 검색" />
      {word ? <Results key={word} word={word} onOpen={onOpen} /> : <Calendar go={go} />}
    </>
  );
}

function Results({ word, onOpen }: { word: string; onOpen: (p: Pick, list: Pick[]) => void }) {
  const { index, days, full } = useNews(), { hide } = useMine();
  const [max, setMax] = useState(PAGE);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; void loadAll().then((ok) => { if (on) setFailed(!ok); }); return () => { on = false; }; }, [index]);
  const found = useMemo(() => (index?.days || []).flatMap(({ date }) => news(days.get(date)).filter((i) => !hidden(i, hide) && matches(i, word)).map((item) => ({ date, item }))), [index, days, hide, word]);
  const shown = found.slice(0, max);
  const note = found.length
    ? `검색 결과 ${found.length}건${full ? "" : failed ? " (지난 뉴스 일부를 불러오지 못했어요)" : " (지난 뉴스를 더 불러오는 중)"}`
    : full ? "맞는 뉴스가 없어요. 다른 단어로 찾아보세요." : failed ? "지난 뉴스를 불러오지 못했어요." : "지난 뉴스를 더 불러오며 찾고 있어요.";
  return (
    <div>
      <p className="note" style={{ marginTop: 16 }}>{note}</p>
      {[...new Set(shown.map((x) => x.date))].map((d) => (
        <section key={d}>
          <h2>{label(d, true)}</h2>
          {shown.filter((x) => x.date === d).map((x) => <Card key={x.item.title} date={d} item={x.item} onOpen={() => onOpen(x, found)} showCat />)}
        </section>
      ))}
      {found.length > max && <button style={{ marginTop: 20 }} onClick={() => setMax(max + PAGE)}>더 보기</button>}
    </div>
  );
}

function Calendar({ go }: { go: (d: string) => void }) {
  const days: DayRef[] = useNews().index?.days || [];
  const last = days[0].date.slice(0, 7), first = days.at(-1)!.date.slice(0, 7);
  const [month, setMonth] = useState(last);
  const [y, m] = month.split("-").map(Number);
  const move = (n: number) => { const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${p2(d.getMonth() + 1)}`); };
  const has = new Set(days.map((d) => d.date));
  return (
    <div className="split">
      <div>
        <div className="mon">
          <button disabled={month <= first} onClick={() => move(-1)}>이전 달</button>
          <h2>{y}년 {m}월</h2>
          <button disabled={month >= last} onClick={() => move(1)}>다음 달</button>
        </div>
        <div className="cal">
          {[...WD].map((w) => <i key={w}>{w}</i>)}
          {Array.from({ length: new Date(y, m - 1, 1).getDay() }, (_, k) => <span key={`x${k}`} />)}
          {Array.from({ length: new Date(y, m, 0).getDate() }, (_, k) => {
            const d = `${month}-${p2(k + 1)}`;
            return has.has(d) ? <button key={d} aria-label={`${label(d)} 브리핑 보기`} onClick={() => go(d)}>{k + 1}</button> : <span key={d}>{k + 1}</span>;
          })}
        </div>
      </div>
      <div>
        <h2>이달의 브리핑</h2>
        {days.filter((d) => d.date.startsWith(month)).map((d) => <button key={d.date} className="row" onClick={() => go(d.date)}><b>{label(d.date)}</b>{d.headline}</button>)}
      </div>
    </div>
  );
}
