// 시간별 날씨: 오늘 0시부터 내일 24시까지 한 시간에 한 칸. 옆으로 밀어서 봐요
import { useLayoutEffect, useRef, useState } from "react";
import { amountOf, dateOf, deg, iconOf, mdOf, nameOf, nowAt, probOf, type Weather } from "../lib/weather";
import { SkyIcon } from "./Sky";

/** 자정 가까이에는 "지금"을 왼쪽으로 붙여서 "내일"과 안 겹치게 해요. 한 칸 폭 · 꺾은선이 그려지는 높이 · 그 아래 줄들의 자리 */
const W = 42, TOP = 46, LOW = 118, ICON = 134, PROB = 173, LINE = 16;
const X = (k: number) => k * W + W / 2;

export function Hours({ w }: { w: Weather }) {
  const box = useRef<HTMLDivElement>(null), now = nowAt(w), [feels, setFeels] = useState(false);
  const temps = w.hours.map((h) => (feels ? h.feels ?? h.temp : h.temp));
  // 비 · 눈의 양은 있는 날만 한 줄 더
  const wet = w.hours.map(amountOf), AMOUNT = PROB + LINE, TIME = PROB + 21 + (wet.some(Boolean) ? LINE : 0), H = TIME + 10;
  // 하루 종일 기온이 비슷한 날에 선이 크게 출렁여 보이지 않게 적어도 6도 폭으로
  const lo = Math.min(...temps), hi = Math.max(...temps), pad = Math.max(0, 6 - (hi - lo)) / 2;
  const Y = (t: number) => LOW - ((t - lo + pad) / (hi - lo + pad * 2)) * (LOW - TOP);
  const k = Math.floor(now), nowY = Y(temps[k] + (temps[k + 1] - temps[k]) * (now - k));
  const at = temps.map((t, i) => `${X(i)},${Y(t).toFixed(1)}`), here = `${X(now).toFixed(1)},${nowY.toFixed(1)}`;
  // 제목 옆 날짜: 자정 선이 가운데를 지나면 내일로, 되돌아오면 오늘로
  const [day, setDay] = useState(0);
  const look = () => {
    const b = box.current, s = b?.firstElementChild;
    if (b && s) setDay(s.getBoundingClientRect().left + X(24) < b.getBoundingClientRect().left + b.clientWidth / 2 ? 1 : 0);
  };
  // 열면 지금부터 보이게. 왼쪽에 지난 한 칸을 남겨서 더 밀 수 있는 걸 알려줘요
  useLayoutEffect(() => { if (box.current) box.current.scrollLeft = X(k) - W * 1.5; look(); }, [w.hours[0].time]);
  return (
    <>
    <div className="hd"><h2>시간별 날씨</h2><span>{dateOf(day, w.hours[day * 24].time.slice(0, 10))}</span></div>
    {w.hours.every((h) => h.feels !== null) && <div className="two">{["기온", "체감온도"].map((t, i) => <button key={t} aria-pressed={feels === !!i} onClick={() => setFeels(!!i)}>{t}</button>)}</div>}
    <div className="hours" ref={box} onScroll={look} tabIndex={0} role="group" aria-label={`시간별 ${feels ? "체감온도" : "날씨"}, 옆으로 밀어서 보기`}>
      <svg width={W * temps.length} height={H} role="img" aria-label={w.hours.filter((_, i) => i % 3 === 0).map((h, i) => `${i * 3 > 24 ? `내일 ${i * 3 - 24}` : i * 3}시 ${nameOf(h.code)} ${deg(temps[i * 3])}`).join(", ")}>
        <path className="cut" d={`M${X(24)} 8V${LOW + 8}`} /><text className="when next" x={X(24) + 6} y={16}>내일 {mdOf(w.hours[24].time)}</text>
        <path className="cut on" d={`M${X(now)} 24V${LOW + 8}`} /><text className={`when on${now > 23.3 ? " end" : ""}`} x={X(now) + (now > 23.3 ? 6 : 0)} y={16}>지금</text>
        <polyline className="past" points={[...at.slice(0, k + 1), here].join(" ")} />
        <polyline points={[here, ...at.slice(k + 1)].join(" ")} />
        {w.hours.map((h, i) => (
          <g key={h.time} className={i < k ? "past" : undefined}>
            <circle cx={X(i)} cy={Y(temps[i])} r={2.5} />
            <text x={X(i) + 2} y={Y(temps[i]) - 9}>{deg(temps[i])}</text>
            <SkyIcon sky={iconOf(h, h.day)} size={22} x={X(i) - 11} y={ICON} />
            <text className="prob" x={X(i)} y={PROB}>{probOf(h)}</text>
            {wet[i] && <text className="wet" x={X(i)} y={AMOUNT}>{wet[i]}</text>}
            <text className="time" x={X(i)} y={TIME}>{i === 48 ? 24 : i % 24}시</text>
          </g>
        ))}
        <circle className="dot" cx={X(now)} cy={nowY} r={5} />
      </svg>
    </div>
    </>
  );
}
