import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { catsOf, headOf, hidden, news, terms, topOf } from "../lib/brief";
import { isRead, toggleFold, useMine } from "../lib/store";
import type { Briefing, Item, Pick } from "../lib/types";
import { Card, TermCard } from "../ui/Card";
import { Dots, jumpTo } from "../ui/Dots";
import { Side, type Section } from "../ui/Side";
import { noteRead } from "./Article";

const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

export function Today({ b, onPrefs, onOpen }: { b: Briefing; onPrefs: () => void; onOpen: (p: Pick, list: Pick[]) => void }) {
  const mine = useMine(), d = b.date;
  const cats = useMemo(() => catsOf(b), [b]);
  const every = news(b);
  const shown = useMemo(() => news(b).filter((i) => !hidden(i, mine.hide)), [b, mine.hide]);
  const sections = useMemo(() => {
    const out: Section[] = [], top = topOf(shown, cats);
    if (top.length) out.push({ id: "sec-top", name: "꼭 볼 소식", items: top });
    for (const c of cats) {
      const items = shown.filter((i) => i.cat === c && !top.includes(i));
      if (items.length) out.push({ id: `sec-${c}`, name: headOf(c), items, cat: c });
    }
    const t = terms(b);
    if (t.length) out.push({ id: "sec-terms", name: "오늘의 용어", items: t, cat: "용어" });
    return out;
  }, [b, cats, shown]);

  const shut = (s: Section) => !!s.cat && mine.folded.includes(s.cat);

  // 다음 뉴스는 지금 보이는 순서대로 (접어둔 분야는 건너뛰어요)
  const open = (date: string, item: Item) => onOpen({ date, item }, sections.filter((s) => s.id !== "sec-terms" && (!shut(s) || s.items.includes(item))).flatMap((s) => s.items.map((i) => ({ date: d, item: i }))));
  // 분야 버튼: 목록에서 그 분야 자리로 바로 가요. 접어뒀으면 펼쳐요
  const pick = (s: Section) => {
    if (s === sections[0]) { scrollTo(0, 0); return; }
    if (shut(s)) flushSync(() => { toggleFold(s.cat!); });
    const e = document.getElementById(s.id);
    // 맨 끝 분야는 아래에 다른 분야가 없으니 올릴 수 있는 만큼 위로
    if (s === sections[sections.length - 1]) e?.scrollIntoView(); else jumpTo(e);
  };
  // 읽는 분야의 버튼을 칠하고, 숨어 있으면 가운데로 데려와요
  const [sec, setSec] = useState("");
  const here = sections.find((s) => s.id === sec) || sections[0];
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const e = chips.current, on = e?.querySelector<HTMLElement>("[aria-current]");
    if (e && on) e.scrollTo({ left: on.offsetLeft - (e.clientWidth - on.offsetWidth) / 2, behavior: calm() ? "auto" : "smooth" });
  }, [here?.id, d]);
  // 버튼이 더 숨어 있는 쪽 끝만 흐리게 하고 화살표를 보여줘요. 끝에 가까워질수록 흐린 폭이 줄어서 사라져요
  const fade = () => {
    const e = chips.current;
    if (!e) return;
    const set = (side: "l" | "r", rest: number) => {
      e.style.setProperty(`--f${side}`, `${Math.min(72, Math.max(0, rest))}px`);
      e.parentElement!.classList.toggle(`more-${side}`, rest > 8);
    };
    set("l", e.scrollLeft);
    set("r", e.scrollWidth - e.clientWidth - e.scrollLeft);
  };
  const slide = (to: 1 | -1) => {
    const e = chips.current!;
    e.scrollBy({ left: to * e.clientWidth * 0.65, behavior: calm() ? "auto" : "smooth" });
  };
  useEffect(() => {
    fade();
    const size = new ResizeObserver(fade); // 화면을 돌리거나 글꼴이 늦게 와도 맞게
    size.observe(chips.current!);
    for (const b of chips.current!.children) size.observe(b);
    return () => size.disconnect();
  }, [sections]);

  const read = shown.filter((i) => isRead(mine, d, i)).length, off = every.length - shown.length;
  return (
    <div className="cols first">
      <div>
        <div className="filt"><div className="chips" ref={chips} onScroll={fade}>
          {sections.map((s) => <button key={s.id} aria-current={s === here ? "location" : undefined} onClick={() => pick(s)}>{s.cat || "꼭 볼 소식"}</button>)}
        </div>
          <button className="slide l" tabIndex={-1} aria-hidden="true" onClick={() => slide(-1)} />
          <button className="slide r" tabIndex={-1} aria-hidden="true" onClick={() => slide(1)} />
        </div>
        {sections.map((s) => {
          const head = <>{s.name}{s.id !== "sec-top" && <small>{s.items.length}{s.id === "sec-terms" ? "개" : "건"}</small>}</>;
          return (
          <section key={s.id} id={s.id} className={s.id === "sec-top" ? "top" : shut(s) ? "shut" : undefined}>
            <h2>{s.cat ? <button className="fold" aria-expanded={!shut(s)} onClick={() => toggleFold(s.cat!)}>{head}</button> : head}</h2>
            {!shut(s) && s.items.map((i) => (s.id === "sec-terms"
              ? <TermCard key={`${d}|${i.title}`} date={d} item={i} />
              : <Card key={`${d}|${i.title}`} date={d} item={i} onOpen={open} showCat={s.id === "sec-top"} />))}
          </section>
          );
        })}
        {!shown.length && <p className="msg">설정에 맞는 소식이 없어요.</p>}
        <div className="end">
          <strong>{read && read === shown.length ? "이날 브리핑을 모두 읽었어요." : "이날 브리핑은 여기까지예요."}</strong>
          <p className="note">AI가 여러 기사를 찾아 요약했어요. 중요한 결정에 쓰기 전에는 원문을 확인해주세요.</p>
          {off > 0 && <p className="note">설정에 따라 {off}건을 숨겼어요.</p>}
          <div className="act" style={{ marginTop: 12 }}>
            <button onClick={() => noteRead(d, shown)}>모두 읽음으로 표시</button>
            {off > 0 && <button onClick={onPrefs}>숨김 설정 보기</button>}
          </div>
        </div>
      </div>
      <Dots sections={sections} shut={shut} onSec={setSec} />
      <Side date={d} sections={sections} onOpen={open} />
    </div>
  );
}
