// 오늘 날씨. 브리핑 위쪽의 기온을 누르면 열려요
import { useEffect, useRef, useState } from "react";
import { clockOf, GRADES, loadOutside, readOutside, useOutside, type Air, type Dust, type Warn } from "../lib/air";
import { amountOf, dayName, deg, iconOf, loadWeather, mdOf, nameOf, noteOf, probOf, skyOf, versusOf, windOf, type Day, type WeatherState } from "../lib/weather";
import { Hours } from "../ui/Hours";
import { SkyIcon } from "../ui/Sky";
import { ArticleBar } from "./Article";

/** 일주일 예보. 막대는 일주일의 가장 추운 기온부터 가장 더운 기온까지에서 그날의 자리 */
function Week({ days }: { days: Day[] }) {
  const lo = Math.min(...days.map((d) => d.min)), all = Math.max(...days.map((d) => d.max)) - lo || 1;
  return (
    <ul>
      {days.map((d, k) => (
        <li key={d.date}>
          <span>{dayName(k, d.date)} <small>{mdOf(d.date)}</small></span>
          <i role="img" aria-label={nameOf(d.code)}><SkyIcon sky={iconOf(d)} size={22} /></i>
          <small className="prob">{probOf(d)}{amountOf(d) && <span>{amountOf(d)}</span>}</small>
          <span className="lo" aria-label={`최저 ${deg(d.min)}`}>{deg(d.min)}</span>
          <div className="mid"><div className="range"><i style={{ left: `${((d.min - lo) / all) * 100}%`, right: `${100 - ((d.max - lo) / all) * 100}%` }} /></div>{d.cold !== null && d.warm !== null && <small>체감 {deg(d.cold)} ~ {deg(d.warm)}</small>}</div>
          <b aria-label={`최고 ${deg(d.max)}`}>{deg(d.max)}</b>
        </li>
      ))}
    </ul>
  );
}

/** 특보. 기상청이 정한 이름 그대로 */
const Warns = ({ list, time }: { list: Warn[]; time: string }) => (
  <div className="warn">
    {list.map((x) => <b key={x.name + x.note}>{x.name}{x.note && <small>{x.note}</small>}</b>)}
    <span>{clockOf(time)} 기준 · 기상청</span>
  </div>
);

/** 대기질. 칸 네 개 중 몇 번째인지로도 보여줘서 색을 몰라도 돼요 */
function Dusts({ air }: { air: Air }) {
  const one = (name: string, d: Dust | null) => d && (
    <div className={d.g > 2 ? "bad" : undefined}>
      <span>{name}</span><b>{GRADES[d.g - 1]}</b>
      <i aria-hidden="true">{GRADES.map((x, k) => <u key={x} className={k < d.g ? "on" : undefined} />)}</i>
      <small>{d.v}㎍/㎥</small>
    </div>
  );
  return (
    <>
      <div className="hd"><h2>대기질</h2><span>{clockOf(air.time, false)} 측정</span></div>
      <div className="dust">{one("미세먼지", air.pm10)}{one("초미세먼지", air.pm25)}</div>
      <p className="tip">{air.at} 측정소{air.road && "(도로 옆이라 조금 높을 수 있어요)"} · 에어코리아(한국환경공단) 실시간 자료라 나중에 바뀔 수 있어요.</p>
    </>
  );
}

/** 새로고침. 왼쪽은 마지막으로 받은 시각. 금방 끝나도 눌린 걸 알 수 있게 적어도 0.6초는 돌아요 */
function Again({ city, at, failed }: { city: string; at: number; failed: boolean }) {
  const [busy, setBusy] = useState(false), on = useRef(true);
  useEffect(() => { on.current = true; return () => { on.current = false; }; }, []);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    await Promise.all([loadWeather(city, true), loadOutside(true), new Promise((r) => setTimeout(r, 600))]);
    if (on.current) setBusy(false);
  };
  const t = new Date(at), time = `${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")}`;
  return (
    <div className="again">
      <span role="status">{busy ? "받는 중" : failed ? "새로 받지 못했어요" : `${time} 업데이트`}</span>
      <button onClick={() => void go()} aria-label="새로고침" aria-disabled={busy} className={busy ? "busy" : undefined}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.6M20 3.8v4.8h-4.8" /></svg>
      </button>
    </div>
  );
}

export function WeatherDay({ city, s, onBack }: { city: string; s: WeatherState; onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null), w = s.w;
  const got = useOutside(), out = readOutside(got.raw, city), lost = got.done && [!out.warns && "특보", !out.air && !out.noAir && "대기질"].filter(Boolean).join("와 ");
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  const notes = w ? [noteOf(w), windOf(w)].filter(Boolean) : [];
  return (
    <>
      <ArticleBar name="뒤로" onBack={onBack} />
      <main className="wrap art sky">
        <div className="title"><h1 ref={title} tabIndex={-1}>{city} · 오늘 날씨</h1>{w && <Again city={city} at={s.at} failed={s.failed || got.failed} />}</div>
        {!!out.warns?.length && <Warns list={out.warns} time={out.warnTime} />}
        {!w ? (s.failed
          ? <div className="msg"><p>날씨를 불러오지 못했어요. 인터넷 연결을 확인해주세요.</p><button style={{ marginTop: 16 }} onClick={() => void loadWeather(city)}>다시 불러오기</button></div>
          : <p className="msg">날씨를 불러오고 있어요.</p>) : (
          <>
            <div className="now"><SkyIcon sky={skyOf(w.code, w.day)} size={48} line={1.6} /><b>{deg(w.temp)}</b><span>{nameOf(w.code)}<br />체감 {deg(w.feels)}</span></div>
            <p>최저 {deg(w.days[0].min)} · 최고 {deg(w.days[0].max)}{w.wind !== null && ` · 바람 초속 ${Math.round(w.wind)}m`}</p>
            {versusOf(w) && <p>{versusOf(w)}</p>}
            {notes.length > 0 && <div className="soon">{notes.map((x) => <p key={x}>{x}</p>)}</div>}
            <Hours w={w} />
            {out.air && <Dusts air={out.air} />}
            {out.noAir && <p className="tip lost">지금은 {city} 측정소의 대기질 값이 비어 있어요.</p>}
            {lost && <p className="tip lost">{lost}{lost.endsWith("질") ? "은" : "는"} 지금 확인하지 못했어요.</p>}
            <h2>일주일 예보</h2>
            <Week days={w.days} />
            <p className="src">{w.time.slice(11)} 기준 · 날씨 자료 <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.ko" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, 수치는 반올림)</p>
          </>
        )}
      </main>
    </>
  );
}
