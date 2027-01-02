import { useState } from "react";
import { WD, label, p2 } from "../lib/brief";
import { useNews } from "../lib/newsData";
import type { DayRef } from "../lib/types";

/** 보던 달. 그날 브리핑을 보고 돌아와도 그대로예요 */
let kept = "";
export const forgetMonth = () => { kept = ""; };

/** 지난 뉴스: 달력과 이달의 브리핑. 검색은 브리핑의 돋보기에서 (Search.tsx) */
export function Archive({ go }: { go: (d: string) => void }) {
  const days: DayRef[] = useNews().index?.days || [];
  const last = days[0].date.slice(0, 7), first = days.at(-1)!.date.slice(0, 7);
  const [month, setMonth] = useState(kept >= first && kept <= last ? kept : last);
  const [y, m] = month.split("-").map(Number);
  const move = (n: number) => { const d = new Date(y, m - 1 + n, 1); setMonth(kept = `${d.getFullYear()}-${p2(d.getMonth() + 1)}`); };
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
