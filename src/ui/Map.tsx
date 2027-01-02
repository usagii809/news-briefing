// 기사 속 지도. 바탕(src/maps)에 그날 기사의 색 · 장소 · 화살표를 얹어요. 자리 계산은 src/lib/map.ts
import { useEffect, useId, useMemo, useState } from "react";
import { digits, show } from "../lib/fig";
import { layout, loadMap, numbers, type MapFig } from "../lib/map";
import type { BaseMap } from "../lib/types";

/** 장소 표시: 공격은 터진 모양, 사고는 마름모, 장소는 동그라미 (색을 못 가려도 모양으로 알게) */
const SHAPE = { 공격: star(9.6, 7.1, 10), 사고: "M0,-10.2L10.2,0L0,10.2L-10.2,0Z", 장소: "M-8,0a8,8 0 1,0 16,0a8,8 0 1,0 -16,0Z" };
function star(out: number, inn: number, n: number) {
  return "M" + Array.from({ length: n * 2 }, (_, k) => { const r = k % 2 ? inn : out, t = (k * Math.PI) / n - Math.PI / 2; return `${(r * Math.cos(t)).toFixed(1)},${(r * Math.sin(t)).toFixed(1)}`; }).join("L") + "Z";
}
const Mark = ({ kind, no }: { kind: keyof typeof SHAPE; no?: number }) => <><path className={`mk-${kind}`} d={SHAPE[kind]} />{no !== undefined && <text className="no" dy=".36em">{no}</text>}</>;

export function MapFigure({ f }: { f: MapFig }) {
  const [m, setMap] = useState<BaseMap>(), [lost, setLost] = useState(false), [tries, setTries] = useState(0);
  const nos = numbers(f.spots), d = digits((f.rows || []).map((r) => r.value));
  const at = useMemo(() => m && layout(m, f, (v) => show(v, "", d, f.sign)), [m, f, d]);
  useEffect(() => {
    let live = true;
    setLost(false);
    loadMap(f.map).then((v) => { if (live) setMap(v); }, () => { if (live) setLost(true); });
    return () => { live = false; };
  }, [f.map, tries]);
  // 지도에 못 적은 값과 이름은 아래에 적어요. 지도를 못 받았으면 모두
  const rest = f.rows?.filter((r) => !at?.written.has(r.name)), plain = f.spots?.filter((s, k) => !nos[k] && !at?.written.has(s.name));
  return (
    <>
      {m && at ? <Drawn f={f} m={m} at={at} d={d} /> : <div className="f-map wait">{lost && <p>지도를 받지 못했어요. <button onClick={() => setTries(tries + 1)}>다시 받기</button></p>}</div>}
      {!!rest?.length && (at || lost) && <ul className="f-rest">{rest.map((r) => <li key={r.name}>{r.name} <b>{show(r.value, f.unit, d, f.sign)}</b></li>)}</ul>}
      {f.keys && <ul className="f-zones">{f.keys.map((k, n) => <li key={k.name}><i className={`k${n} ${k.partly ? "partly" : ""}`} aria-hidden="true" /><span><b>{k.name}</b>{k.partly && " (일부 지역)"}<small>{k.areas.join(", ")}</small></span></li>)}</ul>}
      {(nos.some((n) => n > 0) || f.moves) && (
        <ol className="f-spots">
          {f.spots?.map((s, k) => nos[k] > 0 && <li key={s.name}><svg viewBox="-11 -11 22 22" aria-hidden="true"><Mark kind={s.kind} no={nos[k]} /></svg><span><b>{s.name}</b>{s.kind !== "장소" && <small className="sr"> {s.kind}</small>}{s.what && <span>{s.what}</span>}</span></li>)}
          {f.moves?.map((v) => <li key={`${v.from}|${v.to}`}><svg viewBox="-11 -11 22 22" aria-hidden="true"><path className="go" d="M-9,0H6" /><path className="tip" d="M10,0L3,-4.5V4.5Z" /></svg><span><b>{v.from} → {v.to}</b><span>{v.what}</span></span></li>)}
        </ol>
      )}
      {!!plain?.length && (at || lost) && <p className="f-plain">참고 장소: {plain.map((s) => s.name).join(", ")}</p>}
    </>
  );
}

function Drawn({ f, m, at, d }: { f: MapFig; m: BaseMap; at: ReturnType<typeof layout>; d: number }) {
  const id = useId().replace(/[^\w-]/g, ""), [on, setOn] = useState<string>();
  const { zoom: z, zones, pins, moves, labels } = at;
  const all = (f.rows || []).map((r) => r.value), two = all.some((v) => v < 0) && all.some((v) => v > 0), far = Math.max(0, ...all.map(Math.abs));
  // 범례의 양 끝 = 가장 진하거나 연한 색의 값 (stepOf와 같게)
  const [lo, hi] = two ? [-far, far] : [Math.min(...all), Math.max(...all)], picked = on === undefined ? undefined : zones.find((v) => v.n === on);
  const cls = (v: (typeof zones)[number]) => (v.key !== undefined ? `k${v.key}` : v.step === undefined ? "" : v.step === 0 ? "v0" : `v${v.step} ${two && v.value! > 0 ? "up" : ""}`);
  const say = [f.rows && f.rows.map((r) => `${r.name} ${show(r.value, f.unit, d, f.sign)}`).join(", "), ...(f.keys || []).map((k) => `${k.name}: ${k.areas.join(", ")}`), f.spots && `표시한 곳: ${f.spots.map((s) => s.name).join(", ")}`].filter(Boolean).join(". ");
  return (
    <>
      {f.rows && (
        <div className="f-read">
          {picked?.value !== undefined ? <span><b>{picked.of}</b> {show(picked.value, f.unit, d, f.sign)}</span>
            : <span aria-hidden="true">{show(lo, f.unit, d, f.sign)}<i className={two ? "ramp both" : hi <= 0 ? "ramp rev" : "ramp"} />{show(hi, f.unit, d, f.sign)}</span>}
        </div>
      )}
      <div className="f-map">
        <svg viewBox={`0 0 ${m.w} ${m.h}`} role="img" aria-label={say || f.title}>
          <defs>{f.keys?.map((k, n) => k.partly && <pattern key={k.name} id={`${id}p${n}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform={`rotate(45) scale(${1 / z.k})`}><rect width="5" height="5" className="land" /><rect width="2.2" height="5" className={`k${n}`} /></pattern>)}</defs>
          <g transform={`scale(${z.k}) translate(${-z.x} ${-z.y})`}>
            {m.back?.map((b) => <path key={`${b.n}${b.c}`} className="back" d={b.d} />)}
            {zones.map((v) => <path key={v.n} className={`zone ${v.partly ? "" : cls(v)}`} style={v.partly ? { fill: `url(#${id}p${v.key})` } : undefined} d={v.d} onClick={v.value === undefined ? undefined : () => setOn(on === v.n ? undefined : v.n)} />)}
            {zones.map((v) => (v.key !== undefined || (picked && v.of === picked.of)) && <path key={v.n} className={picked && v.of === picked.of ? "edge on" : "edge"} d={v.d} />)}
          </g>
          {labels.map((l) => l.lead && <g key={l.text}><line className="lead" x1={l.lead[0]} y1={l.lead[1]} x2={l.lead[2]} y2={l.lead[3]} /><circle className="true" cx={l.lead[2]} cy={l.lead[3]} r="1.6" /></g>)}
          {labels.map((l, k) => (
            <text key={k} className={`l-${l.kind}`} x={l.x} y={l.y} fontSize={l.size} textAnchor={l.anchor}>
              {l.sub ? <><tspan x={l.x} dy="-.2em">{l.text}</tspan><tspan x={l.x} dy="1.08em" className="val">{l.sub}</tspan></> : <tspan dy=".36em">{l.text}</tspan>}
            </text>
          ))}
          {moves.map((v) => <g key={v.d}><path className="halo" d={v.d} /><path className="go" d={v.d} /><path className="tip" d="M1,0L-7,-4.5V4.5Z" transform={`translate(${v.end}) rotate(${v.turn})`} /></g>)}
          {pins.map((p) => Math.hypot(p.x - p.tx, p.y - p.ty) > 3 && <g key={p.spot.name}><line className="lead" x1={p.x} y1={p.y} x2={p.tx} y2={p.ty} /><circle className="true" cx={p.tx} cy={p.ty} r="2" /></g>)}
          {pins.map((p) => <g key={p.spot.name} transform={`translate(${p.x} ${p.y})`}>{p.no ? <Mark kind={p.spot.kind} no={p.no} /> : <circle className="true" r="2.6" />}</g>)}
        </svg>
      </div>
    </>
  );
}
