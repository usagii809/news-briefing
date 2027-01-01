// 기사 속 그림. 뉴스 파일의 figs를 앱 색과 글꼴로 그려요. 형식은 docs/figures.md
import { useId, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { barScale, between, digits, gap, nameWidth, show, slopeAt, spanRange, spanText, spanTicks, spread, ticks, wide, yearOf } from "../lib/fig";
import { ICONS } from "../../scripts/fig-icons.mjs";
import type { Fig, Node, Step } from "../lib/types";
import { MapFigure } from "./Map";

type Of<T extends Fig["type"]> = Extract<Fig, { type: T }>;
const css = (o: Record<string, string | number>) => o as CSSProperties;

export function Figure({ fig: f }: { fig: Fig }) {
  const id = useId(), body = draw(f);
  // 나중에 새 그림이 생겨도 예전 앱이 깨지지 않게, 모르는 그림은 건너뛰어요
  if (!body) return null;
  return (
    <figure className="fig" aria-labelledby={id}>
      <b className="ft" id={id}>{f.title}</b>
      {f.note && <small className="fn">{f.note}</small>}
      {body}
      {f.desc && <p className="fd">{f.desc}</p>}
      <figcaption>자료: {f.source}{"asof" in f && ` · ${spanText(f.asof)} 기준`}{f.type === "map" && <small>바탕 지도: {BASE[f.map] || "Natural Earth"}</small>}</figcaption>
    </figure>
  );
}

/** 바탕 지도의 출처 (우리나라 경계는 출처를 꼭 적는 조건이에요) */
const SGIS = "통계청 SGIS, vuski/admdongkor (CC BY 4.0, 단순화)", BASE: Record<string, string> = { 서울: SGIS, 수도권: SGIS, 전국: SGIS };

function draw(f: Fig): ReactNode {
  switch (f.type) {
    case "bars": return <Bars f={f} />;
    case "cols": return <Cols f={f} />;
    case "line": return <Line f={f} />;
    case "slope": return <Slope f={f} />;
    case "share": return <Share f={f} />;
    case "change": return <Change f={f} />;
    case "timeline": return <ol className="f-time">{f.rows.map((r) => <li key={r.when + r.what} className={STATE[r.state]}><b>{r.when}{r.state !== "지남" && <em>{r.state}</em>}</b><span>{r.what}</span></li>)}</ol>;
    case "flow": return <Flow f={f} />;
    case "route": return <Route f={f} />;
    case "map": return <MapFigure f={f} />;
    case "links": return <Links f={f} />;
    case "dots": return <Dots f={f} />;
    case "spans": return <Spans f={f} />;
    case "table": return (
      <table className="f-table" style={css({ "--w": `${nameWidth(f.rows.map((r) => r.name), f.cols.length)}em` })}>
        <thead><tr><td />{f.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{f.rows.map((r) => <tr key={r.name}><th scope="row">{r.name}</th>{r.cells.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
      </table>
    );
    default: return null;
  }
}
const STATE = { 지남: "was", 지금: "now", 예정: "will", 운행: "was", 공사: "now", 계획: "will" };

const Legend = ({ list }: { list: [cls: string, name: string][] }) => <div className="f-key" aria-hidden="true">{list.map(([c, n]) => <span key={c}><i className={c} />{n}</span>)}</div>;
/** 오르내림이 섞여 있을 때만 색을 나눠요 */
const mixed = (rows: { value: number }[]) => rows.some((r) => r.value < 0) && rows.some((r) => r.value > 0);

function Bars({ f }: { f: Of<"bars"> }) {
  // 0~100% 사이의 비율이면 막대 바탕이 100%예요 (96%가 꽉 찬 것처럼 보이지 않게)
  const whole = f.unit === "%" && !f.sign && f.rows.every((r) => r.value >= 0 && r.value <= 100) && f.rows.some((r) => r.value > 50);
  const { zero, box, at } = barScale(f.rows, [...(f.base ? [f.base.value] : []), ...(whole ? [100] : [])]), two = mixed(f.rows);
  const d = digits([...f.rows, ...(f.base ? [f.base] : [])].map((r) => r.value)), line = f.base && at(f.base.value);
  return (
    <>
      {f.base && <div className="f-key"><span><i className="dash" />{f.base.name} {show(f.base.value, f.unit, d, f.sign)}</span></div>}
      <ul className={f.rows.length > 8 ? "f-bars many" : "f-bars"}>
        {f.rows.map((r) => {
          const b = box(r.value);
          return (
            <li key={r.name}>
              <span>{r.name}</span><b>{show(r.value, f.unit, d, f.sign)}</b>
              <div aria-hidden="true" className={whole ? "track" : ""}>
                {r.value !== 0 && <i className={r.value < 0 ? "neg" : two ? "pos up" : "pos"} style={css({ left: `${b.from}%`, width: `${b.size}%` })} />}
                {zero > 0 && <u style={css({ left: `${zero}%` })} />}
                {line !== undefined && <s style={css({ left: `${line}%` })} />}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Cols({ f }: { f: Of<"cols"> }) {
  const { zero, box } = barScale(f.rows), two = mixed(f.rows), d = digits(f.rows.map((r) => r.value));
  // 값 글자는 막대 끝 바깥에: 위 막대는 위, 아래 막대는 아래
  return (
    <ul className="f-cols" style={css({ "--n": f.rows.length })}>
      {f.rows.map((r) => {
        const b = box(r.value), neg = r.value < 0;
        return (
          <li key={r.name}>
            <div className={`${zero > 0 ? "hasneg" : ""} ${zero < 100 ? "haspos" : ""}`}>
              <p>
                {r.value !== 0 && <i className={neg ? "neg" : two ? "pos up" : "pos"} style={css({ bottom: `${b.from}%`, height: `${b.size}%` })} />}
                <u style={css({ bottom: `${zero}%` })} />
                <b style={css(neg ? { top: `${100 - b.from}%` } : { bottom: `${b.from + b.size}%` })}>{show(r.value, f.unit, d, f.sign)}</b>
              </p>
            </div>
            <span>{r.name}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Line({ f }: { f: Of<"line"> }) {
  const [on, setOn] = useState<number>();
  const all = f.lines.flatMap((l) => l.values), t = ticks(all), lo = t[0], hi = t[t.length - 1], d = digits(all), end = f.x.length - 1;
  const x = (k: number) => (k / end) * 100, y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100, k = on ?? end;
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOn(Math.max(0, Math.min(end, Math.round(((e.clientX - r.left) / r.width) * end))));
  };
  const say = f.lines.map((l) => `${l.name}: ${f.x[0]} ${show(l.values[0], f.unit, d)}, ${f.x[end]} ${show(l.values[end], f.unit, d)}, 가장 낮을 때 ${show(Math.min(...l.values), f.unit, d)}, 가장 높을 때 ${show(Math.max(...l.values), f.unit, d)}`).join(". ");
  return (
    <div className="f-line">
      <div className="read"><small>{f.x[k]}</small>{f.lines.map((l, n) => <span key={l.name}>{f.lines.length > 1 && <i className={`c${n}`} />}{f.lines.length > 1 && l.name} <b>{show(l.values[k], f.unit, d)}</b></span>)}</div>
      <div className="plot">
        <div className="area" role="img" aria-label={say} onPointerDown={move} onPointerMove={move} onPointerLeave={() => setOn(undefined)} onPointerCancel={() => setOn(undefined)}>
          {t.map((v) => <hr key={v} style={css({ top: `${y(v)}%` })} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {f.lines.map((l, n) => <polyline key={l.name} className={`c${n}`} points={l.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />)}
          </svg>
          {on !== undefined && <u style={css({ left: `${x(k)}%` })} />}
          {f.lines.map((l, n) => <em key={l.name} className={`c${n}`} style={css({ left: `${x(k)}%`, top: `${y(l.values[k])}%` })} />)}
        </div>
        <div className="ty" aria-hidden="true">{t.map((v) => <span key={v} style={css({ top: `${y(v)}%` })}>{show(v, "", digits(t))}</span>)}</div>
      </div>
      <div className="tx" aria-hidden="true"><span>{f.x[0]}</span><span>{f.x[end]}</span></div>
    </div>
  );
}

/** 두 때 사이에 순위가 뒤바뀐 것을 X자로. 이름은 오른쪽에만 적고(색으로 이어져요) 왼쪽은 값만 적어서 선을 길게 */
const TALL = 176;
function Slope({ f }: { f: Of<"slope"> }) {
  const all = f.lines.flatMap((l) => l.values), at = slopeAt(all), d = digits(all), y = (v: number) => at(v) * TALL;
  const side = (k: 0 | 1) => {
    const tops = spread(f.lines.map((l) => y(l.values[k])), k ? 42 : 24), text = f.lines.map((l) => show(l.values[k], f.unit, d));
    // 칸은 글자만큼만: 이름은 13px, 값은 16px
    const w = Math.ceil(Math.max(...text.map((t) => wide(t) * 16), ...(k ? f.lines.map((l) => wide(l.name) * 13) : []))) + 2;
    return <div className={`s${k}`} style={css({ width: `${w}px` })}>{f.lines.map((l, n) => <p key={l.name} className={`c${n}`} style={css({ top: `${tops[n]}px` })}>{k === 1 && <span>{l.name}</span>}<b>{text[n]}</b></p>)}</div>;
  };
  const say = f.lines.map((l) => `${l.name}: ${f.x[0]} ${show(l.values[0], f.unit, d)}, ${f.x[1]} ${show(l.values[1], f.unit, d)}`).join(". ");
  return (
    <div className={f.guess ? "f-slope guess" : "f-slope"} role="img" aria-label={say}>
      <div className="plot" style={css({ height: `${TALL}px` })}>
        {side(0)}
        <div className="area">
          {f.x.map((t, k) => <small key={t} style={css({ left: `${k * 100}%` })}>{t}</small>)}
          <svg viewBox={`0 0 100 ${TALL}`} preserveAspectRatio="none">{f.lines.map((l, n) => <line key={l.name} className={`c${n}`} x1="0" y1={y(l.values[0])} x2="100" y2={y(l.values[1])} />)}</svg>
          {f.lines.map((l, n) => l.values.map((v, k) => <em key={l.name + k} className={`c${n} ${k ? "to" : ""}`} style={css({ left: `${k * 100}%`, top: `${y(v)}px` })} />))}
        </div>
        {side(1)}
      </div>
    </div>
  );
}

function Share({ f }: { f: Of<"share"> }) {
  const sum = f.rows.reduce((s, r) => s + r.value, 0), d = digits(f.rows.map((r) => r.value));
  return (
    <div className="f-share">
      <div className="parts" aria-hidden="true">{f.rows.map((r, n) => r.value > 0 && <i key={r.name} className={`c${n}`} style={css({ flexGrow: r.value / sum })} />)}</div>
      <ul>{f.rows.map((r, n) => <li key={r.name}><i className={`c${n}`} aria-hidden="true" /><span>{r.name}</span><b>{show(r.value, f.unit, d)}{f.unit !== "%" && <small>{((r.value / sum) * 100).toFixed(1)}%</small>}</b></li>)}</ul>
    </div>
  );
}

function Change({ f }: { f: Of<"change"> }) {
  const g = gap(f.from.value, f.to.value, f.unit);
  const [from, to] = [f.from, f.to].map((r) => show(r.value, f.unit, digits([r.value])));
  const text = g && (g.diff ? show(g.diff, g.unit, digits([g.diff]), true) : "변화 없음");
  const mid = !!text && between(from, to, text);
  return (
    <div className="f-change">
      <p><small>{f.from.name}</small><b>{from}</b></p>
      <div>{mid && <em>{text}</em>}<i aria-hidden="true" /></div>
      <p><small>{f.to.name}</small><b>{to}</b></p>
      {text && !mid && <em className="under">{text}</em>}
    </div>
  );
}

const Steps = ({ list }: { list: Step[] }) => <ol>{list.map((s) => <li key={s.title} className={s.now ? "now" : ""}><Icon name={s.icon} /><b>{s.title}</b>{s.sub && <span>{s.sub}</span>}</li>)}</ol>;
function Flow({ f }: { f: Of<"flow"> }) {
  return (
    <div className="f-flow">
      {f.steps && <Steps list={f.steps} />}
      {f.cases && <div className={f.steps ? "cases then" : "cases"}>{f.cases.map((c) => <section key={c.when} aria-label={c.when}><b className="when">{c.when}</b><Steps list={c.steps} /></section>)}</div>}
    </div>
  );
}

function Route({ f }: { f: Of<"route"> }) {
  const used = (["운행", "공사", "계획"] as const).filter((s) => f.stops.some((x) => x.state === s));
  return (
    <>
      <Legend list={used.map((s) => [`stop ${STATE[s]}`, s === "운행" ? "운행 중" : s === "공사" ? "공사 중" : "계획"])} />
      <ol className="f-route">{f.stops.map((s, n) => {
        // 두 역 사이의 줄은 덜 된 쪽 상태를 따라요 (공사 중인 역까지 운행하는 것처럼 보이지 않게)
        const next = f.stops[n + 1], rank = ["운행", "공사", "계획"];
        const seg = next && STATE[rank[Math.max(rank.indexOf(s.state), rank.indexOf(next.state))] as "운행"];
        return <li key={s.name} className={`${STATE[s.state]} ${seg ? `to-${seg}` : ""}`}><b>{s.name}</b>{s.sub && <span>{s.sub}</span>}<small className="sr">{s.state}</small></li>;
      })}</ol>
    </>
  );
}

export const Icon = ({ name }: { name?: string }) => (name && Object.hasOwn(ICONS, name) ? <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={(ICONS as Record<string, string>)[name]} /></svg> : null);

/** 관계도: 위(from)에서 가운데(hub)로, 가운데에서 아래(to)로. 화살표마다 무엇인지 적어요 */
function Links({ f }: { f: Of<"links"> }) {
  const box = (n: Node) => <div className="node"><Icon name={n.icon} /><b>{n.name}</b></div>;
  return (
    <div className="f-links">
      {f.from && <ul className="from" style={css({ "--n": f.from.length })}>{f.from.map((n) => <li key={n.name}>{box(n)}<em>{n.what}</em></li>)}</ul>}
      <div className="hub"><Icon name={f.hub.icon} /><b>{f.hub.name}</b>{f.hub.sub && <span>{f.hub.sub}</span>}</div>
      {f.to && <ul className="to">{f.to.map((n) => <li key={n.name}><em>{n.what}</em>{box(n)}</li>)}</ul>}
    </div>
  );
}

/** 몇 중 몇 */
function Dots({ f }: { f: Of<"dots"> }) {
  return (
    <ul className="f-dots">
      {f.rows.map((r) => (
        <li key={r.name}>
          <span>{r.name}</span><b>{f.of}{f.unit} 중 {r.on}{f.unit}</b>
          <div aria-hidden="true" style={css({ "--n": f.of > 10 ? 10 : f.of })}>{Array.from({ length: f.of }, (_, k) => <i key={k} className={k < r.on ? "on" : ""}><Icon name={f.icon} /></i>)}</div>
        </li>
      ))}
    </ul>
  );
}

/** 기간: 줄마다 언제부터 언제까지인지. 끝이 없으면 한 점 */
function Spans({ f }: { f: Of<"spans"> }) {
  const parts = f.rows.flatMap((r) => r.parts), now = yearOf(f.asof);
  const a = Math.min(...parts.map((p) => yearOf(p.from))), b = Math.max(...parts.map((p) => yearOf(p.to || p.from, !!p.to))), pad = (b - a) * 0.03 || 0.1, lo = a - pad, hi = b + pad;
  const at = (v: number) => ((v - lo) / (hi - lo)) * 100, t = spanTicks(lo, hi), on = now >= lo && now <= hi;
  return (
    <div className="f-spans">
      <ul>
        {f.rows.map((r) => (
          <li key={r.name}>
            <b>{r.name}</b>
            <div aria-hidden="true">
              {t.map((v) => <hr key={v.at} style={css({ left: `${at(v.at)}%` })} />)}
              {r.parts.map((p) => p.to
                ? <i key={p.from + p.what} className={STATE[p.state]} style={css({ left: `${at(yearOf(p.from))}%`, width: `${at(yearOf(p.to, true)) - at(yearOf(p.from))}%` })} />
                : <i key={p.from + p.what} className={`dot ${STATE[p.state]}`} style={css({ left: `${at(yearOf(p.from))}%` })} />)}
              {on && <u style={css({ left: `${at(now)}%` })} />}
            </div>
            {r.parts.map((p) => <span key={p.from + p.what}><i className={`${STATE[p.state]} ${p.to ? "" : "dot"}`} aria-hidden="true" />{spanRange(p.from, p.to)} <em>{p.what}</em><small className="sr"> {p.state}</small></span>)}
          </li>
        ))}
      </ul>
      <div className="tx" aria-hidden="true">{t.map((v) => <span key={v.at} style={css({ left: `${at(v.at)}%` })}>{v.text}</span>)}</div>
      {on && <div className="f-key" aria-hidden="true"><span><i className="dash" />기준일</span></div>}
    </div>
  );
}
