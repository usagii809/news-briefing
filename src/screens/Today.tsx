import { useEffect, useMemo, useRef } from "react";
import { catsOf, headOf, hidden, news, terms, topOf } from "../lib/brief";
import { isRead, toggleFold, useMine } from "../lib/store";
import type { Briefing, Item, Pick } from "../lib/types";
import { Card, TermCard } from "../ui/Card";
import { Dots } from "../ui/Dots";
import { Side, type Section } from "../ui/Side";
import { noteRead } from "./Article";

export function Today({ b, cat, onCat, onPrefs, onOpen }: { b: Briefing; cat: string; onCat: (c: string) => void; onPrefs: () => void; onOpen: (p: Pick, list: Pick[]) => void }) {
  const mine = useMine(), d = b.date;
  const cats = useMemo(() => catsOf(b), [b]);
  const now = cats.includes(cat) ? cat : "전체";
  const every = news(b);
  const shown = useMemo(() => news(b).filter((i) => !hidden(i, mine.hide)), [b, mine.hide]);
  const sections = useMemo(() => {
    const out: Section[] = [], all = now === "전체", top = all ? topOf(shown, cats) : [];
    if (top.length) out.push({ id: "sec-top", name: "꼭 볼 소식", items: top });
    for (const c of cats) {
      if (!all && now !== c) continue;
      const items = shown.filter((i) => i.cat === c && !top.includes(i));
      if (items.length) out.push({ id: `sec-${c}`, name: headOf(c), items, cat: c });
    }
    const t = terms(b);
    if (all && t.length) out.push({ id: "sec-terms", name: "오늘의 용어", items: t, cat: "용어" });
    return out;
  }, [b, cats, now, shown]);

  // 분야를 하나만 골라 볼 때는 접어뒀어도 펼쳐서 보여줘요
  const shut = (s: Section) => now === "전체" && !!s.cat && mine.folded.includes(s.cat);

  // 다음 뉴스는 지금 보이는 순서대로 (분야를 골랐으면 그 분야 안에서, 접어둔 분야는 건너뛰어요)
  const open = (date: string, item: Item) => onOpen({ date, item }, sections.filter((s) => s.id !== "sec-terms" && (!shut(s) || s.items.includes(item))).flatMap((s) => s.items.map((i) => ({ date: d, item: i }))));
  const pick = (c: string) => {
    onCat(c);
    const top = document.getElementById("main")!.offsetTop;
    if (scrollY > top) scrollTo(0, top);
  };
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = chips.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (on) chips.current!.scrollLeft = on.offsetLeft - 60;
  }, [now, d]);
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
    e.scrollBy({ left: to * e.clientWidth * 0.65, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  };
  useEffect(() => {
    fade();
    const size = new ResizeObserver(fade); // 화면을 돌리거나 글꼴이 늦게 와도 맞게
    size.observe(chips.current!);
    for (const b of chips.current!.children) size.observe(b);
    return () => size.disconnect();
  }, [cats]);

  const read = shown.filter((i) => isRead(mine, d, i)).length, off = every.length - shown.length;
  return (
    <div className="cols first">
      <div>
        <div className="filt"><div className="chips" ref={chips} onScroll={fade}>
          {["전체", ...cats].map((c) => <button key={c} aria-pressed={c === now} onClick={() => pick(c)}>{c}</button>)}
        </div>
          <button className="slide l" tabIndex={-1} aria-hidden="true" onClick={() => slide(-1)} />
          <button className="slide r" tabIndex={-1} aria-hidden="true" onClick={() => slide(1)} />
        </div>
        {sections.map((s) => {
          const head = <>{s.name}{s.id !== "sec-top" && <small>{s.items.length}{s.id === "sec-terms" ? "개" : "건"}</small>}</>;
          return (
          <section key={s.id} id={s.id} className={s.id === "sec-top" ? "top" : shut(s) ? "shut" : undefined}>
            <h2>{s.cat && now === "전체" ? <button className="fold" aria-expanded={!shut(s)} onClick={() => toggleFold(s.cat!)}>{head}</button> : head}</h2>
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
      <Dots sections={sections} shut={shut} />
      <Side date={d} sections={sections} onAll={now === "전체" ? null : () => pick("전체")} onOpen={open} />
    </div>
  );
}
