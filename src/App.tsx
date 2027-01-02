import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { DAY, catsOf, clock, dayOf, glossary, hidden, inOrder, kid, label, news, termKeys } from "./lib/brief";
import { leaveOldDay, stampDay } from "./lib/newDay";
import { loadDay, retry, useNews } from "./lib/newsData";
import { isRead, useMine } from "./lib/store";
import { useSwipe } from "./lib/swipe";
import type { DayRef, Pick, Seen } from "./lib/types";
import { updateToLatest, useNewer, writing } from "./lib/version";
import { readOutside, useOutside, watchOutside } from "./lib/air";
import { deg, nameOf, skyOf, useWeather, watchWeather } from "./lib/weather";
import { Archive } from "./screens/Archive";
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
import { Overlay } from "./ui/overlay";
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
  const h = decodeURIComponent(location.hash.slice(1));
  const [date, id] = h.split("/");
  if (id && DAY.test(date)) return { view: "today", cur: date, over: "", art: { date, id } };
  if (DAY.test(h)) return { view: "today", cur: h, over: "", art: null };
  return { view: h === "saved" ? "prefs" : VIEWS.find((v) => v[0] === h)?.[0] || "today", cur: null, over: OVERS.find((o) => o === h) || "", art: null };
}
/** 다른 화면을 열기 전에 보던 곳. id: 눌러 연 기사 */
interface Left { hash: string; y: number; day?: string; id?: string }
const setHash = (h: string) => { try { history.replaceState(null, "", `#${h}`); } catch { /* 주소를 못 바꿔도 괜찮아요 */ } };

/** 업데이트 시각. 오늘 올라왔으면 시각만 보여줘요. 아침 8시 반이 지났는데 오늘 것이 없으면 알려줘요 */
export function stampOf(latest: DayRef, stale: boolean, now = new Date()) {
  const u = new Date(latest.updatedAt);
  const when = clock(latest.updatedAt) || label(latest.date);
  if (stale) return `연결이 불안정해 최신이 아닐 수 있어요 (${when})`;
  if (latest.date < dayOf(now) && now.getHours() * 60 + now.getMinutes() >= 510) return `오늘 브리핑이 아직 없어요. 마지막 업데이트 ${when}`;
  return `${dayOf(u) === dayOf(now) ? when.split(" ").pop() : when} 업데이트`;
}

export default function App() {
  const n = useNews(), mine = useMine();
  const [{ view, cur, over, art }, setAt] = useState(fromHash);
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

  useEffect(() => {
    // 뒤로 가기(화면 밀기)로 기사 · 검색 · 날씨를 닫으면 보던 목록 그대로 돌아가요
    const f = () => {
      const to = fromHash(), here = location.hash;
      setAt((was) => (to.art ? { ...was, art: to.art }
        : to.over ? { ...was, over: to.over, art: null }
        : was.over && home.current?.hash === here ? { ...was, over: "", art: null }
        : was.art && left.current?.hash === here ? { ...was, art: null } : to));
    };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { document.documentElement.style.setProperty("--fs", `${mine.size}px`); }, [mine.size]);

  const sky = useWeather();
  useEffect(() => watchWeather(mine.city), [mine.city]);
  const warns = readOutside(useOutside().raw, mine.city).warns || [];
  useEffect(watchOutside, []);

  // 화면이나 날짜가 바뀌면 맨 위부터 (밤새 켜둔 앱에 새 브리핑이 왔을 때도)
  // left: 기사를 열기 전의 목록(검색 결과일 수도) · home: 검색 · 날씨 · 스크랩을 열기 전의 메뉴
  const left = useRef<Left | null>(null), home = useRef<Left | null>(null);
  const spot = useRef<{ day?: string; y: number } | null>(null); // 지표로 가기 전에 보던 브리핑 자리
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = !day; return; } if (!art && !over) scrollTo(0, 0); }, [view, day?.date]);

  // 다른 메뉴에 다녀와도 보던 날 그대로. 브리핑에서 브리핑을 한 번 더 누르면 오늘로
  const show = (v: View) => {
    const keep = v === "today" && view === "today" ? null : cur;
    if (cur && !keep) opened.clear();
    if (view === "today" && v === "market") spot.current = { day: day?.date, y: scrollY };
    // 지표는 밀어서 오가니까, 돌아오면 읽던 자리 그대로
    const y = view === "market" && v === "today" && spot.current?.day === day?.date ? spot.current?.y || 0 : 0;
    flushSync(() => setAt({ view: v, cur: keep, over: "", art: null }));
    setHash((v === "today" && keep) || v);
    scrollTo(0, y);
  };
  const go = (d: string) => { opened.clear(); setAt({ view: "today", cur: d === days[0]?.date ? null : d, over: "", art: null }); setHash(d); };

  /** 뒤로 가기로 돌아올 수 있게 주소를 하나 쌓아요 */
  const push = (hash: string) => {
    try {
      history.scrollRestoration = "manual"; // 목록 자리는 아래에서 직접 되돌려요
      history.pushState({ list: true }, "", hash);
      history.scrollRestoration = "auto";
    } catch { /* 주소를 못 바꿔도 화면은 열려요 */ }
  };
  // 검색 열기. 아이폰은 누른 그 순간에 초점을 줘야 자판이 올라와서, 검색창을 바로 그리고(flushSync) 초점을 줘요
  const openOver = (to: Exclude<Over, "">) => {
    home.current = { hash: location.hash, y: scrollY, day: day?.date };
    push(`#${to}`);
    flushSync(() => setAt((was) => ({ ...was, over: to })));
    scrollTo(0, 0);
  };
  const openFind = () => {
    openOver("search");
    document.getElementById("q")?.focus({ preventScroll: true });
  };

  // 브리핑에서 왼쪽으로 밀면 지표 (돌아올 때는 지표에서 오른쪽으로: screens/Market.tsx)
  useSwipe(view === "today" && !over && !art && !!day, "left", () => show("market"));

  // 기사 열기: 주소를 쌓고, 보던 자리를 적어둬요
  const openNews = (p: Pick, list: Pick[]) => openAt(p.date, p.item, list);
  /** 용어가 나온 뉴스로. 그날 뉴스는 열면서 받아요. 기사를 읽던 중이면 뒤로 가기로 그 기사에 돌아와요 */
  const openSeen = (s: Seen) => { if (!art || art.date !== s.date || art.id !== kid(s.date, s)) openAt(s.date, s, []); };
  const openAt = (date: string, i: { title: string }, list: Pick[]) => {
    if (!art) { // 기사에서 기사로 가면 처음 목록과 보던 자리는 그대로 둬요
      left.current = { hash: location.hash, y: scrollY, day: day?.date, id: kid(date, i) };
      setQueue(list);
    }
    push(hrefOf(date, i));
    setAt((was) => ({ ...was, art: { date, id: kid(date, i) } }));
  };
  // 다음 뉴스는 주소를 쌓지 않아서, 몇 개를 읽어도 뒤로 가기 한 번이면 목록이에요
  const openNext = (p: Pick) => {
    try { history.replaceState(history.state, "", hrefOf(p.date, p.item)); } catch { /* 괜찮아요 */ }
    setAt((was) => ({ ...was, art: { date: p.date, id: kid(p.date, p.item) } }));
  };
  const back = () => {
    if ((history.state as { list?: boolean } | null)?.list) { history.back(); return; }
    setHash(art ? art.date : view); // 받은 주소로 바로 연 기사 · 검색 · 날씨
    setAt((was) => ({ ...was, over: "", art: null }));
  };
  // 목록으로 돌아오면 보던 자리로. 다음 뉴스로 멀리 갔으면 마지막에 읽은 기사가 보이게
  const was = useRef({ art, over });
  useLayoutEffect(() => {
    const { art: last, over: had } = was.current, l = had && !over ? home.current : left.current;
    was.current = { art, over };
    if (art || !(last || (had && !over))) return;
    // 브리핑은 그사이 다른 날로 바뀌었으면 맨 위부터
    const same = !!l && (!!over || l.day === day?.date);
    scrollTo(0, same ? l.y : 0);
    if (!last || (had && !over)) return;
    // 검색 뒤에 숨은 브리핑에도 같은 기사가 있을 수 있어서, 보이는 것만 찾아요
    const row = [...document.querySelectorAll<HTMLElement>("a.it")].find((a) => a.getAttribute("href") === `#${last.date}/${last.id}` && a.offsetParent);
    if (!row) return;
    const r = row.getBoundingClientRect();
    if (!(same && last.id === l.id) && (r.top < 70 || r.bottom > innerHeight - 80)) row.scrollIntoView({ block: "center" });
    row.focus({ preventScroll: true });
  }, [art, over]);

  // 날짜가 바뀐 뒤 다시 보면 읽던 기사를 닫고 오늘 브리핑부터. 그러면 새 버전도 바로 받아요
  useEffect(() => {
    const f = () => {
      if (document.visibilityState !== "visible") { stampDay(); return; }
      if (writing() || !leaveOldDay()) return;
      opened.clear();
      left.current = home.current = null;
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
