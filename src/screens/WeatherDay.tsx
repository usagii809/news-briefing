// 오늘 날씨. 브리핑 위쪽의 기온을 누르면 열려요
import { useEffect, useRef } from "react";
import { dayName, deg, iconOf, loadWeather, nameOf, noteOf, probOf, skyOf, type Day, type WeatherState } from "../lib/weather";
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
          <span>{dayName(k, d.date)} <small>{Number(d.date.slice(5, 7))}/{Number(d.date.slice(8))}</small></span>
          <i role="img" aria-label={nameOf(d.code)}><SkyIcon sky={iconOf(d)} size={22} /></i>
          <small className="prob">{probOf(d)}</small>
          <span className="lo" aria-label={`최저 ${deg(d.min)}`}>{deg(d.min)}</span>
          <div className="range"><i style={{ left: `${((d.min - lo) / all) * 100}%`, right: `${100 - ((d.max - lo) / all) * 100}%` }} /></div>
          <b aria-label={`최고 ${deg(d.max)}`}>{deg(d.max)}</b>
        </li>
      ))}
    </ul>
  );
}

export function WeatherDay({ city, s, onBack }: { city: string; s: WeatherState; onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null), w = s.w;
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  const note = w && noteOf(w);
  return (
    <>
      <ArticleBar name="뒤로" onBack={onBack} />
      <main className="wrap art sky">
        <h1 ref={title} tabIndex={-1}>{city} · 오늘 날씨</h1>
        {!w ? (s.failed
          ? <div className="msg"><p>날씨를 불러오지 못했어요. 인터넷 연결을 확인해주세요.</p><button style={{ marginTop: 16 }} onClick={() => void loadWeather(city)}>다시 불러오기</button></div>
          : <p className="msg">날씨를 불러오고 있어요.</p>) : (
          <>
            <div className="now"><SkyIcon sky={skyOf(w.code, w.day)} size={48} line={1.6} /><b>{deg(w.temp)}</b><span>{nameOf(w.code)}<br />체감 {deg(w.feels)}</span></div>
            <p>최저 {deg(w.days[0].min)} · 최고 {deg(w.days[0].max)}</p>
            {note && <p className="soon">{note}</p>}
            <h2>시간별 날씨</h2>
            <Hours w={w} />
            <h2>일주일 예보</h2>
            <Week days={w.days} />
            <p className="src">{w.time.slice(11)} 기준 · 날씨 자료 <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.ko" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, 기온은 반올림)</p>
          </>
        )}
      </main>
    </>
  );
}
