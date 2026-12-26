import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DAY, dayOf, glossary, hidden, label, news, p2, termKeys } from "./lib/brief";
import { loadDay, retry, useNews } from "./lib/newsData";
import { isRead, useMine } from "./lib/store";
import type { DayRef } from "./lib/types";
import { useUpdateAvailable } from "./lib/version";
import { Archive } from "./screens/Archive";
import { SavedList } from "./screens/Saved";
import { Settings } from "./screens/Settings";
import { Terms } from "./screens/Terms";
import { Today } from "./screens/Today";
import { opened } from "./ui/Card";
import { Overlay, sheetOpen } from "./ui/overlay";

const VIEWS = [["today", "브리핑"], ["archive", "지난 뉴스"], ["saved", "스크랩"], ["terms", "용어집"], ["prefs", "설정"]] as const;
type View = (typeof VIEWS)[number][0];

/** 주소 뒤 #2026-12-26 · #archive 로 바로 열어요 (뉴스를 가족에게 보낼 때도) */
function fromHash(): { view: View; cur: string | null } {
  const h = decodeURIComponent(location.hash.slice(1));
  if (DAY.test(h)) return { view: "today", cur: h };
  return { view: VIEWS.find((v) => v[0] === h)?.[0] || "today", cur: null };
}
const setHash = (h: string) => { try { history.replaceState(null, "", `#${h}`); } catch { /* 주소를 못 바꿔도 괜찮아요 */ } };

/** 업데이트 시각. 오늘 올라왔으면 시각만 보여줘요. 아침 8시 반이 지났는데 오늘 것이 없으면 알려줘요 */
export function stampOf(latest: DayRef, stale: boolean, now = new Date()) {
  const u = new Date(latest.updatedAt);
  const when = Number.isNaN(u.getTime()) ? label(latest.date) : `${u.getMonth() + 1}월 ${u.getDate()}일 ${p2(u.getHours())}:${p2(u.getMinutes())}`;
  if (stale) return `연결이 불안정해 최신이 아닐 수 있어요 (${when})`;
  if (latest.date < dayOf(now) && now.getHours() * 60 + now.getMinutes() >= 510) return `오늘 브리핑이 아직 없어요. 마지막 업데이트 ${when}`;
  return `${dayOf(u) === dayOf(now) ? when.split(" ").pop() : when} 업데이트`;
}

export default function App() {
  const n = useNews(), mine = useMine();
  const [{ view, cur }, setAt] = useState(fromHash);
  const [cat, setCat] = useState("전체"), [q, setQ] = useState(""), [tq, setTq] = useState("");

  const days = n.index?.days || [];
  const at = Math.max(0, days.findIndex((d) => d.date === cur));
  const day: DayRef | undefined = days[at];
  const b = day && n.days.get(day.date), lost = !!day && n.lost.has(day.date);

  // 보는 날을 받고, 다음에 누를 이전 날도 미리 받아둬요
  useEffect(() => {
    if (!day) return;
    void loadDay(day.date).then(() => { const prev = days[at + 1]; if (prev) void loadDay(prev.date); });
  }, [n.index, day?.date, lost]);

  const list = useMemo(() => glossary(n.terms), [n.terms]);
  const keys = useMemo(() => termKeys(list), [list]);

  useEffect(() => {
    const f = () => setAt(fromHash());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { document.documentElement.style.setProperty("--fs", `${mine.size}px`); }, [mine.size]);

  // 화면이나 날짜가 바뀌면 맨 위부터 (밤새 켜둔 앱에 새 브리핑이 왔을 때도)
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = !day; return; } scrollTo(0, 0); }, [view, day?.date]);

  const show = useCallback((v: View) => { setAt({ view: v, cur: null }); setHash(v); scrollTo(0, 0); }, []);
  const go = (d: string) => { opened.clear(); setAt({ view: "today", cur: d === days[0]?.date ? null : d }); setHash(d); };

  // 읽는 중(기사를 펼쳤거나 내려가 있거나 글자를 쓰는 중)이면 새 버전으로 저절로 바꾸지 않아요
  const newer = useUpdateAvailable(() => !sheetOpen() && scrollY < 100 && !opened.size && document.activeElement?.tagName !== "INPUT");

  const shown = news(b).filter((i) => !hidden(i, mine.hide)), read = day ? shown.filter((i) => isRead(mine, day.date, i)).length : 0;
  const empty = !day;
  return (
    <>
      <header><div className="wrap">
        <div className="bar"><b>뉴스 브리핑</b>
          <nav id="tabs" aria-label="메뉴">{VIEWS.map(([k, name]) => <button key={k} aria-current={k === view ? "page" : undefined} onClick={() => show(k)}>{name}</button>)}</nav>
        </div>
        {(view === "today" || empty) && (
          <div id="hero">
            <div className="day">
              <h1 id="date">{day ? label(day.date) : n.stale ? "연결 안 됨" : n.index ? "첫 브리핑을 기다려요" : "불러오는 중"}</h1>
              {days.length > 1 && (
                <div className="nav">
                  <button disabled={at >= days.length - 1} onClick={() => go(days[at + 1].date)}>이전</button>
                  <button disabled={at <= 0} onClick={() => go(days[at - 1].date)}>다음</button>
                </div>
              )}
            </div>
            {day && (
              <div className="prog">
                <div>{b && <span id="cnt">{shown.length}건 중 {read}건 읽음 · </span>}<span id="stamp" role="status">{stampOf(days[0], n.stale)}</span></div>
                <div className="track"><i style={{ width: `${shown.length ? (read / shown.length) * 100 : 0}%` }} /></div>
              </div>
            )}
          </div>
        )}
      </div></header>
      <main className="wrap" id="main">
        {empty || (view === "today" && !b) ? (
          empty && n.index && !n.stale ? <p className="msg">아직 저장된 브리핑이 없어요. 첫 브리핑이 올라오면 여기에 나타나요.</p>
          : lost || (empty && n.stale) ? <div className="msg"><p>뉴스를 불러오지 못했어요. 인터넷 연결을 확인해주세요.</p><button style={{ marginTop: 16 }} onClick={retry}>다시 불러오기</button></div>
          : <p className="msg">브리핑을 불러오고 있어요.</p>
        ) : view === "today" ? <Today b={b!} keys={keys} cat={cat} onCat={setCat} onPrefs={() => show("prefs")} />
          : view === "archive" ? <Archive q={q} onQ={setQ} keys={keys} go={go} />
          : view === "saved" ? <SavedList keys={keys} />
          : view === "terms" ? <Terms list={list} q={tq} onQ={setTq} />
          : <Settings newer={newer} />}
      </main>
      <Overlay />
    </>
  );
}
