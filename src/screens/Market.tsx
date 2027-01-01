// 경제 지표와 일정. 브리핑 위쪽의 "지표"를 누르거나 브리핑에서 왼쪽으로 밀면 열려요
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { EVENT_KINDS } from "../../scripts/market-list.mjs";
import { RANGES, agenda, cut, dayText, diffOf, embedUrl, groupsOf, isLate, isPast, leftText, loadMarket, nextOf, rangeFor, rangeName, stampOf, stepOf, todayOf, useMarket, valueOf, watchMarket, type Embed, type Event, type Market as Data, type Point, type Range, type Series } from "../lib/market";
import { setRange, useMine } from "../lib/store";
import { useSwipe } from "../lib/swipe";
import { dateOf } from "../lib/weather";
import { Again } from "../ui/Again";
import { Plot, Spark } from "../ui/Plot";
import { ArticleBar } from "./Article";

const MARK = { up: "▲", down: "▼", same: "" };
const KINDS = EVENT_KINDS as Record<string, string>;
/** "1월 8일 (금)" */
const dayLabel = (date: string) => dateOf(9, date).replace(/^\S+ /, "");

/** 지표 한 줄. 누르면 아래에 그래프가 펼쳐져요 */
function Row({ s, all, range, open, onOpen }: { s: Series; all: Point[]; range: Range; open: boolean; onOpen: (e: MouseEvent) => void }) {
  const r = rangeFor(s, range), { list, full } = useMemo(() => cut(all, r), [all, r]);
  const last = all[all.length - 1], step = stepOf(s, all), move = diffOf(s, list[0].v, last.v);
  const low = list.reduce((a, p) => (p.v < a.v ? p : a)), high = list.reduce((a, p) => (p.v > a.v ? p : a));
  return (
    <li className={open ? "open" : undefined}>
      <button className="mk-row" aria-expanded={open} onClick={onOpen}>
        <span className="nm">{s.name}<small>{stampOf(s, all)}</small></span>
        <Spark list={list} />
        <span className="vl"><b>{valueOf(s, last.v)}</b>{step && <small className={step.way}>{MARK[step.way]} {step.text.replace(/^[+-]/, "")}</small>}</span>
      </button>
      {open && (
        <div className="mk-more">
          <Plot s={s} list={list} />
          <p>{full ? `${rangeName(r)} 동안` : `${dayText(s, list[0].date)}부터`} <b>{move.text}</b></p>
          {low.v !== high.v && <p className="sub">가장 낮을 때 {valueOf(s, low.v)} ({dayText(s, low.date)})<br />가장 높을 때 {valueOf(s, high.v)} ({dayText(s, high.date)})</p>}
          <p className="sub">{s.note}</p>
          {isLate(s, all, todayOf()) && <p className="sub late">새 값이 늦어지고 있어요. {dayText(s, last.date)} 값이에요.</p>}
          <p className="src">자료: <a href={s.src.url} target="_blank" rel="noopener noreferrer">{s.src.name}</a></p>
        </div>
      )}
    </li>
  );
}

const darkOf = () => matchMedia("(prefers-color-scheme:dark)");
const useDark = () => useSyncExternalStore((f) => { const q = darkOf(); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, () => darkOf().matches);
const useOnline = () => useSyncExternalStore((f) => { addEventListener("online", f); addEventListener("offline", f); return () => { removeEventListener("online", f); removeEventListener("offline", f); }; }, () => navigator.onLine);

/** 값을 옮겨 적을 수 없는 지수는 TradingView의 위젯으로. key가 바뀌면 새로 끼워서 뒤로 가기에 쌓이지 않아요 */
function Widget({ e, range }: { e: Embed; range: Range }) {
  const src = embedUrl(e.symbol, range, useDark()), online = useOnline();
  return (
    <figure>
      <figcaption><b>{e.name}</b><small>{e.note}</small></figcaption>
      {online ? <iframe key={src} src={src} title={`${e.name} 그래프`} loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" /> : <p>인터넷에 연결되면 보여요</p>}
    </figure>
  );
}

const Tag = ({ e }: { e: Event }) => <div><small className="kd">{KINDS[e.kind]}</small>{!e.sure && <small className="guess">예상</small>}</div>;

/** 처음에 보여주는 날 수 */
const DAYS = 8;
function Agenda({ m }: { m: Data }) {
  const [kind, setKind] = useState(""), [all, setAll] = useState(false);
  const days = agenda(m.events, kind), shown = all ? days : days.slice(0, DAYS);
  return (
    <section>
      <div className="chips">{[["", "전체"], ...Object.entries(KINDS)].map(([k, name]) => <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setAll(false); }}>{name}</button>)}</div>
      {!days.length && <p className="msg">정해진 일정이 없어요.</p>}
      <ol className="mk-days">
        {shown.map((d) => (
          <li key={d.date}>
            <h2>{dayLabel(d.date)}<small>{leftText(d.left)}</small></h2>
            <ul>{d.list.map((e) => <li key={e.name} className={isPast(e) ? "past" : undefined}><span className="tm">{e.time || "시각 미정"}</span><div><b>{e.name}</b>{e.note && <p>{e.note}</p>}<Tag e={e} /></div></li>)}</ul>
          </li>
        ))}
      </ol>
      {days.length > shown.length && <div className="act"><button onClick={() => setAll(true)}>{days.length - shown.length}일 더 보기</button></div>}
      <p className="tip">한국 시각이에요. "예상"은 회사가 아직 날짜를 알리지 않아 바뀔 수 있어요.</p>
    </section>
  );
}

export function Market({ onBack }: { onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null), { m, done, failed } = useMarket(), mine = useMine();
  const [tab, setTab] = useState<"line" | "day">("line"), [open, setOpen] = useState("");
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  useEffect(watchMarket, []);
  useSwipe(true, "right", onBack);
  const next = m && nextOf(m.events), more = next ? next.list.length - 1 : 0;
  // 위에서 펼쳐 둔 것이 접히며 누른 줄이 밀려나지 않게, 누른 자리에 그대로 둬요
  const toggle = (id: string) => (e: MouseEvent) => {
    const row = e.currentTarget, top = row.getBoundingClientRect().top;
    flushSync(() => setOpen(open === id ? "" : id));
    scrollBy(0, row.getBoundingClientRect().top - top);
  };
  const to = (t: typeof tab) => { setTab(t); scrollTo(0, 0); };
  return (
    <>
      <ArticleBar name="브리핑" onBack={onBack} />
      <main className="wrap art mk">
        <div className="title"><h1 ref={title} tabIndex={-1}>경제 지표</h1>{m && <Again at={m.at} failed={failed} load={() => loadMarket(true)} />}</div>
        <div className="two">{([["line", "지표"], ["day", "일정"]] as const).map(([k, name]) => <button key={k} aria-pressed={tab === k} onClick={() => to(k)}>{name}</button>)}</div>
        {tab === "day" ? (m ? <Agenda m={m} /> : <Wait failed={done && failed} what="일정" />) : (
          <>
            {next && <button className="mk-next" onClick={() => to("day")}><small>다음 일정 · {dayLabel(next.date)} {leftText(next.left)}</small><b>{next.list[0].name}{more > 0 && ` 외 ${more}건`}</b></button>}
            <div className="mk-range" role="group" aria-label="그래프 기간">{RANGES.map(([k, name]) => <button key={k} aria-pressed={mine.range === k} onClick={() => setRange(k)}>{name}</button>)}</div>
            {groupsOf(m?.lines || {}).map((g) => (
              <section key={g.name}>
                <h2>{g.name}</h2>
                {g.embeds.length > 0 && <div className="mk-embeds">{g.embeds.map((e) => <Widget key={e.id} e={e} range={mine.range} />)}</div>}
                {g.series.length > 0 && <ul className="mk-list">{g.series.map((s) => <Row key={s.id} s={s} all={m!.lines[s.id]} range={mine.range} open={open === s.id} onOpen={toggle(s.id)} />)}</ul>}
              </section>
            ))}
            {!m && <Wait failed={done && failed} what="나머지 지표" />}
            <p className="tip">값 아래는 바로 앞 거래일(물가 · 고용은 앞 달, 기준금리는 앞 금리)과 견준 폭이에요. 실시간이 아니고, 투자 결정에는 원래 자료를 확인해주세요.</p>
            <p className="tip">S&amp;P 500 · 나스닥 100 · VIX는 지수를 따라가는 상품(CFD)의 가격이라 실제 지수와 조금 다를 수 있어요. 위젯 제공: <a href="https://kr.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView</a></p>
          </>
        )}
      </main>
    </>
  );
}

const Wait = ({ failed, what }: { failed: boolean; what: string }) => (failed
  ? <div className="msg"><p>{what}{what.endsWith("정") ? "을" : "를"} 불러오지 못했어요. 인터넷 연결을 확인해주세요.</p><button style={{ marginTop: 16 }} onClick={() => void loadMarket(true)}>다시 불러오기</button></div>
  : <p className="msg">{what}{what.endsWith("정") ? "을" : "를"} 불러오고 있어요.</p>);
