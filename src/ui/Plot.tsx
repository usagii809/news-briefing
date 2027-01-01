// 지표의 꺾은선: 목록의 작은 선(Spark)과 펼친 그래프(Plot). 계산은 lib/market.ts
import { useEffect, useState, type PointerEvent } from "react";
import { digits, show, ticks } from "../lib/fig";
import { dayText, nearest, placeOf, valueOf, type Point, type Series } from "../lib/market";

const path = (at: { x: number; y: number }[]) => at.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");

export function Spark({ list }: { list: Point[] }) {
  const all = list.map((p) => p.v), lo = Math.min(...all), hi = Math.max(...all);
  // 하나도 안 바뀌었으면 가운데에 곧은 선
  const at = lo === hi ? [{ x: 0, y: 50 }, { x: 100, y: 50 }] : placeOf(list, lo, hi);
  return <svg className="spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={path(at)} /></svg>;
}

export function Plot({ s, list }: { s: Series; list: Point[] }) {
  const [on, setOn] = useState<number | null>(null);
  useEffect(() => setOn(null), [list]);
  const all = list.map((p) => p.v), lo = Math.min(...all), hi = Math.max(...all);
  const t = ticks(all), d = digits(t), end = list.length - 1, at = placeOf(list, t[0], t[t.length - 1]), k = Math.min(on ?? end, end);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOn(nearest(at, ((e.clientX - r.left) / r.width) * 100));
  };
  const key = (e: React.KeyboardEvent) => {
    const one = Math.max(1, Math.round(end / 120)), far = Math.max(1, Math.round(end / 10));
    const to = { ArrowLeft: k - one, ArrowDown: k - one, ArrowRight: k + one, ArrowUp: k + one, PageDown: k - far, PageUp: k + far, Home: 0, End: end }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setOn(Math.max(0, Math.min(end, to)));
  };
  const mid = list[nearest(at, 50)];
  return (
    <div className="mk-plot">
      <p className="read"><small>{dayText(s, list[k].date)}</small> <b>{valueOf(s, list[k].v)}</b></p>
      <div className="plot">
        <div className="area" role="slider" tabIndex={0} aria-label={`${s.name} 그래프. 가장 낮을 때 ${valueOf(s, lo)}, 가장 높을 때 ${valueOf(s, hi)}`} aria-valuemin={0} aria-valuemax={end} aria-valuenow={k} aria-valuetext={`${dayText(s, list[k].date)} ${valueOf(s, list[k].v)}`}
          onPointerDown={move} onPointerMove={move} onPointerLeave={() => setOn(null)} onPointerCancel={() => setOn(null)} onKeyDown={key} onBlur={() => setOn(null)}>
          {t.map((v) => <hr key={v} style={{ top: `${100 - ((v - t[0]) / (t[t.length - 1] - t[0])) * 100}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={`0,100 ${path(at)} 100,100`} /><polyline points={path(at)} /></svg>
          {on !== null && <u style={{ left: `${at[k].x}%` }} />}
          <em style={{ left: `${at[k].x}%`, top: `${at[k].y}%` }} />
        </div>
        <div className="ty" aria-hidden="true">{t.map((v) => <span key={v} style={{ top: `${100 - ((v - t[0]) / (t[t.length - 1] - t[0])) * 100}%` }}>{show(v, "", d)}</span>)}</div>
      </div>
      <div className="tx" aria-hidden="true"><span>{dayText(s, list[0].date)}</span>{list.length > 4 && <span>{dayText(s, mid.date)}</span>}<span>{dayText(s, list[end].date)}</span></div>
    </div>
  );
}
