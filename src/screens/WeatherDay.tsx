// 오늘 날씨. 브리핑 위쪽의 기온을 누르면 열려요
import { useEffect, useRef } from "react";
import { deg, linesOf, loadWeather, nameOf, noteOf, skyOf, type WeatherState } from "../lib/weather";
import { SkyIcon } from "../ui/Sky";
import { ArticleBar } from "./Article";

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
            <p>최저 {deg(w.min)} · 최고 {deg(w.max)}</p>
            {note && <p className="soon">{note}</p>}
            <ul>{linesOf(w).map((l) => <li key={l.name}><span>{l.name}</span><i role="img" aria-label={l.what}><SkyIcon sky={l.sky} size={22} /></i><b>{deg(l.temp)}</b><span>{l.wet}</span></li>)}</ul>
            <p className="src">{w.time.slice(11)} 기준 · 날씨 자료 <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.ko" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, 기온은 반올림)</p>
          </>
        )}
      </main>
    </>
  );
}
