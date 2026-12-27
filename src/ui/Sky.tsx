import type { Sky } from "../lib/weather";

const CLOUD = "M7 14.5a4 4 0 0 1-.4-8 5.6 5.6 0 0 1 10.8 1.2 3.4 3.4 0 0 1-.4 6.8z";
const LINES: Record<Sky, string> = {
  sun: "M16.2 12a4.2 4.2 0 1 1-8.4 0 4.2 4.2 0 0 1 8.4 0zM12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7",
  moon: "M20 14.2A8.3 8.3 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2z",
  cloud: "M7 18.5a4 4 0 0 1-.4-8 5.6 5.6 0 0 1 10.8 1.2 3.4 3.4 0 0 1-.4 6.8z",
  fog: `${CLOUD}M5 18h14M8 21.3h8`,
  rain: `${CLOUD}M8.6 18l-1 3M12.6 18l-1 3M16.6 18l-1 3`,
  snow: `${CLOUD}M8 18.3h.01M12 18.3h.01M16 18.3h.01M10 21.3h.01M14 21.3h.01`,
  storm: `${CLOUD}M12.6 13.5l-2.4 3.8h3.6l-2.4 4.2`
};
/** 날씨 아이콘. 글자(이모티콘)는 휴대폰마다 모양이 달라서 선으로 직접 그려요 */
export const SkyIcon = ({ sky, size, line = 2, x, y }: { sky: Sky; size: number; line?: number; x?: number; y?: number }) => (
  <svg x={x} y={y} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={LINES[sky]} /></svg>
);
