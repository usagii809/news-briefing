import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { DAY, catsOf, clock, dayOf, glossary, hidden, inOrder, kid, label, news, termKeys } from "./lib/brief";
import { leaveOldDay, stampDay } from "./lib/newDay";
import { loadDay, retry, useNews } from "./lib/newsData";
import { isRead, useMine } from "./lib/store";
import { useSwipe } from "./lib/swipe";
import { dropAsk, hasNext, here, pushMark, setHash } from "./lib/trail";
import type { DayRef, Pick, Seen } from "./lib/types";
import { updateToLatest, useNewer, writing } from "./lib/version";
import { readOutside, useOutside, watchOutside } from "./lib/air";
import { deg, nameOf, skyOf, useWeather, watchWeather } from "./lib/weather";
import { Archive, forgetMonth } from "./screens/Archive";
import { Article, ArticleBar } from "./screens/Article";
import { Market } from "./screens/Market";
import { SavedList } from "./screens/Saved";
import { Search } from "./screens/Search";
import { Settings } from "./screens/Settings";
import { Terms, type TermsAt } from "./screens/Terms";
import { Today } from "./screens/Today";
import { WeatherDay } from "./screens/WeatherDay";
import { hrefOf, opened } from "./ui/Card";
import { Glass } from "./ui/Glass";
import { Overlay, closeSheet } from "./ui/overlay";
import { SkyIcon } from "./ui/Sky";
import { Keys, OpenSeen } from "./ui/term";
import { ToTop } from "./ui/ToTop";

const VIEWS = [["today", "브리핑"], ["market", "지표"], ["archive", "지난 뉴스"], ["terms", "용어집"], ["prefs", "설정"]] as const;
type View = (typeof VIEWS)[number][0];

/** 메뉴 위에 겹쳐 여는 화면. 검색 · 날씨는 브리핑에서, 스크랩은 설정에서 */
const OVERS = ["search", "weather", "saved"] as const;
type Over = "" | (typeof OVERS)[number];
/** 보는 곳: 화면 · 날짜 · 겹쳐 연 검색 · 날씨 · 스크랩 · 열어둔 기사 (목록 → 검색 → 기사 순서로 겹치고, 뒤의 것은 그대로 숨겨둬요) */
interface At { view: View; cur: string | null; over: Over; art: { date: string; id: string } | null }

/** 주소 뒤 #2026-12-26 · #2026-12-26/기사번호 · #archive · #market · #search · #weather · #saved 로 바로 열어요 (뉴스를 가족에게 보낼 때도) */
function fromHash(): At {
  let h = location.hash.slice(1);
  try { h = decodeURIComponent(h); } catch { /* 깨진 주소면 첫 화면 */ }
  const [date, id] = h.split("/");
  if (id && DAY.test(date)) return { view: "today", cur: date, over: "", art: { date, id } };
  if (DAY.test(h)) return { view: "today", cur: h, over: "", art: null };
  return { view: h === "saved" ? "prefs" : VIEWS.find((v) => v[0] === h)?.[0] || "today", cur: null, over: OVERS.find((o) => o === h) || "", art: null };
}
/** 떠난 화면. 돌아오면 이대로 다시 보여줘요. day: 보던 날 · id: 눌러 연 기사 */
interface Left { at: At; y: number; day?: string; id?: string }

/** 업데이트 시각. 오늘 올라왔으면 시각만 보여줘요. 아침 8시 반이 지났는데 오늘 것이 없으면 알려줘요 */
export function stampOf(latest: DayRef, stale: boolean, now = new Date()) {
  const u = new Date(latest.updatedAt);
  const when = clock(latest.updatedAt) || label(latest.date);
  if (stale) return `연결이 불안정해 최신이 아닐 수 있어요 (${when})`;
  if (latest.date < dayOf(now) && now.getHours() * 60 + now.getMinutes() >= 510) return `오늘 브리핑이 아직 없어요. 마지막 업데이트 ${when}`;
  return `${dayOf(u) === dayOf(now) ? when.split(" ").pop() : when} 업데이트`;
}

/** 지표가 옆에서 들어오는 움직임. 아이폰이 화면을 밀어 넘긴 뒤에는 또 움직이지 않게 꺼요 */
const slide = (on: boolean) => document.documentElement.classList.toggle("mk-slide", on);

export default function App() {
  const n = useNews(), mine = useMine();
  const [at0, setAt] = useState(fromHash), { view, cur, over, art } = at0;
  const [queue, setQueue] = useState<Pick[]>([]);
  const [termsAt, setTermsAt] = useState<TermsAt>({ q: "", known: false, field: "", span: 0 });

  const days = n.index?.days || [];
  const at = Math.max(0, days.findIndex((d) => d.date === cur));
  const day: DayRef | undefined = days[at];
  const b = day && n.days.get(day.date), lost = !!day && n.lost.has(day.date);

  // 보는 날을 받고, 다음에 누를 이전 날도 미리 받아둬요
  useEffect(() => {
    if (!day) return;
    void loadDay(day.date).then(() => { const prev = days[at + 1]; if (prev) void loadDay(prev.date); });
  }, [n.index, day?.date, lost]);

  // 주소로 바로 연 기사는 그날 브리핑도 받아요
  useEffect(() => { if (art) void loadDay(art.date); }, [n.index, art?.date, n.lost]);

  const list = useMemo(() => glossary(n.terms), [n.terms]);
  const keys = useMemo(() => termKeys(list), [list]);

  // 이동 기록마다 떠날 때의 화면을 적어두고, 뒤로 · 앞으로 가면(화면 밀기) 그대로 되살려요
  const lefts = useRef(new Map<string, Left>()), key = useRef(""), live = useRef({ at: at0, day: day?.date });
  live.current = { at: at0, day: day?.date };
  const leave = (id?: string) => { lefts.current.set(key.current, { ...live.current, y: scrollY, id }); };
  /** 돌아온 화면의 보던 자리로. last: 방금 닫은 기사. 다음 뉴스로 멀리 갔으면 그 기사가 보이게 */
  const land = (to: At, l: Left | undefined, last: At["art"]) => {
    // 브리핑은 그사이 다른 날로 바뀌었으면 맨 위부터. 지표는 펼친 것이 접혀 있어서 늘 맨 위부터
    const same = !!l && (!!to.art || !!to.over || (to.view === "today" ? l.day === live.current.day : to.view !== "market"));
    scrollTo(0, same ? l.y : 0);
    if (!last || to.art) return;
    // 검색 뒤에 숨은 브리핑에도 같은 기사가 있을 수 있어서, 보이는 것만 찾아요
    const row = [...document.querySelectorAll<HTMLElement>("a.it")].find((a) => a.getAttribute("href") === `#${last.date}/${last.id}` && a.offsetParent);
    if (!row) return;
    const r = row.getBoundingClientRect();
    if (!(same && last.id === l.id) && (r.top < 70 || r.bottom > innerHeight - 80)) row.scrollIntoView({ block: "center" });
    row.focus({ preventScroll: true });
  };
  useEffect(() => {
    try { history.scrollRestoration = "manual"; } catch { /* 괜찮아요 */ } // 보던 자리는 land가 되돌려요
    dropAsk();
    key.current = here().k;
    const f = () => {
      const m = here();
      if (m.ask) { history.back(); return; } // 이미 닫은 확인 창
      if (m.k === key.current) return; // 확인 창만 닫혔어요
      const was = live.current.at, l = lefts.current.get(m.k), h = fromHash();
      leave(lefts.current.get(key.current)?.id);
      key.current = m.k;
      const to = l?.at || (h.art ? { ...was, art: h.art } : h.over ? { ...was, over: h.over, art: null } : h);
      closeSheet();
      slide(false);
      flushSync(() => setAt(to));
      land(to, l, was.art);
    };
    addEventListener("popstate", f);
    return () => removeEventListener("popstate", f);
  }, []);
  useEffect(() => { document.documentElement.style.setProperty("--fs", `${mine.size}px`); }, [mine.size]);

  const sky = useWeather();
  useEffect(() => watchWeather(mine.city), [mine.city]);
  const warns = readOutside(useOutside().raw, mine.city).warns || [];
  useEffect(watchOutside, []);

  // 보던 날짜가 바뀌면 맨 위부터 (밤새 켜둔 앱에 새 브리핑이 왔을 때)
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = !day; return; } if (view === "today" && !art && !over) scrollTo(0, 0); }, [day?.date]);

  /** 다른 화면으로. 늘 주소를 하나 쌓아서, 뒤로 가면 바로 앞에 보던 화면이에요. id: 눌러 연 기사 */
  const move = (to: At, hash: string, y = 0, id?: string) => {
    leave(id);
    pushMark(hash);
    key.current = here().k;
    flushSync(() => setAt(to));
    scrollTo(0, y);
  };
  // 다른 메뉴에 다녀와도 보던 날과 읽던 자리 그대로. 브리핑에서 브리핑을 한 번 더 누르면 오늘로
  const spot = useRef<{ day?: string; y: number } | null>(null);
  const prevY = (to: At) => (to.view === "today" && spot.current?.day === live.current.day ? spot.current?.y || 0 : 0);
  const show = (v: View) => {
    const again = v === view;
    if (again && !(v === "today" && cur)) { scrollTo(0, 0); return; }
    const to: At = { view: v, cur: again ? null : cur, over: "", art: null };
    if (again) opened.clear();
    else if (view === "today") spot.current = { day: day?.date, y: scrollY };
    // 바로 앞이 그 브리핑이면 쌓지 않고 뒤로 가요
    const prev = v === "today" && !again ? lefts.current.get(here().prev || "")?.at : undefined;
    if (prev && here().list && prev.view === "today" && prev.cur === cur && !prev.over && !prev.art) {
      const from = key.current;
      history.back();
      // 지표의 위젯이 스스로 기록을 쌓았으면 뒤로 가도 지표 그대로라서, 그때는 바로 옮겨요
      setTimeout(() => { if (key.current === from && live.current.at.view === view) move(to, cur || v, prevY(to)); }, 300);
      return;
    }
    slide(v === "market");
    move(to, (v === "today" && to.cur) || v, again ? 0 : prevY(to));
  };
  const go = (d: string) => { opened.clear(); move({ view: "today", cur: d === days[0]?.date ? null : d, over: "", art: null }, d); };

  // 검색 열기. 아이폰은 누른 그 순간에 초점을 줘야 자판이 올라와서, 검색창을 바로 그리고(move의 flushSync) 초점을 줘요
  const openOver = (to: Exclude<Over, "">) => move({ view, cur, over: to, art: null }, to);
  const openFind = () => {
    openOver("search");
    document.getElementById("q")?.focus({ preventScroll: true });
  };

  // 브리핑에서 왼쪽으로 밀면 지표 (돌아올 때는 지표에서 오른쪽으로: screens/Market.tsx)
  useSwipe(view === "today" && !over && !art && !!day, "left", () => show("market"), hasNext);

  // 기사 열기: 주소를 쌓고, 보던 자리를 적어둬요
  const openNews = (p: Pick, list: Pick[]) => openAt(p.date, p.item, list);
  /** 용어가 나온 뉴스로. 그날 뉴스는 열면서 받아요. 기사를 읽던 중이면 뒤로 가기로 그 기사에 돌아와요 */
  const openSeen = (s: Seen) => { if (!art || art.date !== s.date || art.id !== kid(s.date, s)) openAt(s.date, s, []); };
  const openAt = (date: string, i: { title: string }, list: Pick[]) => {
    if (!art) setQueue(list); // 기사에서 기사로 가면 처음 목록은 그대로 둬요
    move({ ...at0, art: { date, id: kid(date, i) } }, hrefOf(date, i).slice(1), 0, kid(date, i));
  };
  // 다음 뉴스는 주소를 쌓지 않아서, 몇 개를 읽어도 뒤로 가기 한 번이면 목록이에요
  const openNext = (p: Pick) => {
    try { history.replaceState(history.state, "", hrefOf(p.date, p.item)); } catch { /* 괜찮아요 */ }
    setAt((was) => ({ ...was, art: { date: p.date, id: kid(p.date, p.item) } }));
  };
  const back = () => {
    if (here().list) { history.back(); return; }
    setHash(art ? art.date : view); // 받은 주소로 바로 연 기사 · 검색 · 날씨
    const to: At = { ...at0, over: "", art: null };
    flushSync(() => setAt(to));
    land(to, undefined, art);
  };

  // 날짜가 바뀐 뒤 다시 보면 읽던 기사를 닫고 오늘 브리핑부터. 그러면 새 버전도 바로 받아요
  useEffect(() => {
    const f = () => {
      if (document.visibilityState !== "visible") { stampDay(); return; }
      if (writing() || !leaveOldDay()) return;
      opened.clear();
      lefts.current.clear();
      forgetMonth();
      spot.current = null;
      key.current = here().k;
      flushSync(() => setAt({ view: "today", cur: null, over: "", art: null }));
      scrollTo(0, 0);
    };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  // 읽는 중(기사 · 검색 · 날씨 · 스크랩 · 지표를 열었거나 내려가 있거나 글자를 쓰는 중)이면 새 버전으로 저절로 바꾸지 않아요
  const newer = useNewer(() => !writing() && !art && !over && view !== "market" && scrollY < 100 && !opened.size);
  const update = () => {
    if (!newer) return;
    (document.activeElement as HTMLElement | null)?.blur(); // 아이폰은 버튼을 눌러도 입력칸에 초점이 남아요
    void updateToLatest(newer, () => !writing());
  };

  const shown = news(b).filter((i) => !hidden(i, mine.hide)), read = day ? shown.filter((i) => isRead(mine, day.date, i)).length : 0;
  const empty = !day;

  // 열어둔 기사 찾기: 누른 목록 → 그날 브리핑 → 스크랩 순서로
  const isArt = (p: Pick) => !!art && p.date === art.date && kid(p.date, p.item) === art.id;
  const artDay = art ? n.days.get(art.date) : undefined;
  const seq: Pick[] = !art ? [] : queue.some(isArt) ? queue
    : inOrder(news(artDay).filter((i) => !hidden(i, mine.hide) || isArt({ date: art.date, item: i })), catsOf(artDay, mine.order)).map((item) => ({ date: art.date, item }));
  const pos = seq.findIndex(isArt), one: Pick | undefined = art ? seq[pos] || mine.saved[art.id] : undefined;
  // 내용은 그날 브리핑에서 봐요 (스크랩에 담아둔 기사에는 나중에 나온 후속과 달라진 내용이 없어서)
  const item = art ? news(artDay).find((i) => kid(art.date, i) === art.id) || one?.item : undefined;
  const waiting = !!art && !one && !n.lost.has(art.date) && !n.stale && (!n.index || (!artDay && days.some((d) => d.date === art.date)));
  return (
    <Keys.Provider value={keys}><OpenSeen.Provider value={openSeen}>
      {art && (one
        ? <Article date={one.date} item={item || one.item} written={(item || one.item).written || artDay?.updatedAt || days.find((d) => d.date === one.date)?.updatedAt} rel={item?.rel} keys={keys} place={pos >= 0 ? `${pos + 1} / ${seq.length}` : ""} next={pos < 0 ? [] : seq.slice(pos + 1).filter((p) => !hidden(p.item, mine.hide)).slice(0, 3)} onNext={openNext} onBack={back} />
        : <><ArticleBar onBack={back} /><main className="wrap art"><p className="msg">{waiting ? "기사를 불러오고 있어요." : "이 기사를 불러오지 못했어요."}</p></main></>)}
      {over === "search" && <div hidden={!!art}><Search list={list} onOpen={openNews} onBack={back} /></div>}
      {over === "weather" && !art && <WeatherDay city={mine.city} s={sky} onBack={back} />}
      {over === "saved" && <div hidden={!!art}><ArticleBar name="설정" onBack={back} /><main className="wrap art"><SavedList onOpen={openNews} /></main></div>}
      <div hidden={!!art || !!over}>
      <header><div className="wrap">
        <div className="bar"><b>뉴스 브리핑</b>
          {view === "today" && !empty && sky.w && <button id="sky" aria-label={`${mine.city} ${nameOf(sky.w.code)} ${deg(sky.w.temp)}${warns.map((x) => `, ${x.name}`).join("")}, 오늘 날씨 보기`} onClick={() => openOver("weather")}><SkyIcon sky={skyOf(sky.w.code, sky.w.day)} size={20} />{deg(sky.w.temp)}{warns.length > 0 && <i />}</button>}
          {view === "today" && !empty && <button id="find" aria-label="뉴스와 용어 검색" onClick={openFind}><Glass /></button>}
          <nav id="tabs" aria-label="메뉴">{VIEWS.map(([k, name]) => <button key={k} aria-current={k === view ? "page" : undefined} onClick={() => show(k)}>{name}{k === "prefs" && newer && <i className="new" role="img" aria-label="새 버전 있음" />}</button>)}</nav>
        </div>
        {(view === "today" || (empty && view !== "market")) && (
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
        {view === "market" ? <Market onBack={() => show("today")} /> : empty || (view === "today" && !b) ? (
          empty && n.index && !n.stale ? <p className="msg">아직 저장된 브리핑이 없어요. 첫 브리핑이 올라오면 여기에 나타나요.</p>
          : lost || (empty && n.stale) ? <div className="msg"><p>뉴스를 불러오지 못했어요. 인터넷 연결을 확인해주세요.</p><button style={{ marginTop: 16 }} onClick={retry}>다시 불러오기</button></div>
          : <p className="msg">브리핑을 불러오고 있어요.</p>
        ) : view === "today" ? <Today b={b!} changed={at === 0 ? n.index?.changed : undefined} onPrefs={() => show("prefs")} onTerms={() => show("terms")} onOpen={openNews} />
          : view === "archive" ? <Archive go={go} />
          : view === "terms" ? <Terms list={list} today={days[0].date} at={termsAt} onAt={setTermsAt} />
          : <Settings newer={newer} onUpdate={update} onSaved={() => openOver("saved")} />}
      </main>
      </div>
      {!art && <ToTop />}
      <Overlay />
    </OpenSeen.Provider></Keys.Provider>
  );
}
