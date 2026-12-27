import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { catsOf, headOf, hidden, news, termName, terms, topOf } from "../lib/brief";
import { isRead, toggleFold, useMine } from "../lib/store";
import type { Briefing, Changes, Item, Pick } from "../lib/types";
import { Card, TermCard } from "../ui/Card";
import { Changed } from "../ui/Changed";
import { ChipRow } from "../ui/ChipRow";
import { Dots, jumpTo } from "../ui/Dots";
import { Side, type Section } from "../ui/Side";
import { noteRead } from "./Article";

/** 브리핑에 보여주는 용어 수. 나머지는 용어집에서 */
const TERMS = 5;

export function Today({ b, changed, onPrefs, onTerms, onOpen }: { b: Briefing; /** 가장 최근 브리핑을 볼 때만 */ changed?: Changes; onPrefs: () => void; onTerms: () => void; onOpen: (p: Pick, list: Pick[]) => void }) {
  const mine = useMine(), d = b.date;
  const cats = useMemo(() => catsOf(b, mine.order), [b, mine.order]);
  const every = news(b);
  const shown = useMemo(() => news(b).filter((i) => !hidden(i, mine.hide)), [b, mine.hide]);
  const sections = useMemo(() => {
    const out: Section[] = [], top = topOf(shown, cats);
    if (top.length) out.push({ id: "sec-top", name: "꼭 볼 소식", items: top });
    for (const c of cats) {
      const items = shown.filter((i) => i.cat === c && !top.includes(i));
      if (items.length) out.push({ id: `sec-${c}`, name: headOf(c), items, cat: c });
    }
    const t = terms(b).filter((i) => !mine.known.includes(termName(i.title))).slice(0, TERMS);
    if (t.length) out.push({ id: "sec-terms", name: "오늘의 용어", items: t, cat: "용어" });
    return out;
  }, [b, cats, shown, mine.known]);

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
  const read = shown.filter((i) => isRead(mine, d, i)).length, off = every.length - shown.length;
  // 저녁에 새로 붙었으면 맨 위에. 다음 날 아침 브리핑이 올라오면 새 뉴스가 먼저라 아래로 내려가요
  const fresh = !!changed && changed.on >= d;
  return (
    <div className="cols first">
      <div>
        {changed && fresh && <Changed {...changed} />}
        <ChipRow at={`${here?.id}|${d}`}>
          {sections.map((s) => <button key={s.id} aria-current={s === here ? "location" : undefined} onClick={() => pick(s)}>{s.cat || "꼭 볼 소식"}</button>)}
        </ChipRow>
        {sections.map((s) => {
          const head = <>{s.name}{s.id !== "sec-top" && <small>{s.items.length}{s.id === "sec-terms" ? "개" : "건"}</small>}</>;
          return (
          <section key={s.id} id={s.id} className={s.id === "sec-top" ? "top" : shut(s) ? "shut" : undefined}>
            <h2>{s.cat ? <button className="fold" aria-expanded={!shut(s)} onClick={() => toggleFold(s.cat!)}>{head}</button> : head}</h2>
            {!shut(s) && s.items.map((i) => (s.id === "sec-terms"
              ? <TermCard key={`${d}|${i.title}`} date={d} item={i} />
              : <Card key={`${d}|${i.title}`} date={d} item={i} onOpen={open} showCat={s.id === "sec-top"} />))}
            {!shut(s) && s.id === "sec-terms" && <div className="act more"><button onClick={onTerms}>용어집 보기</button></div>}
          </section>
          );
        })}
        {!shown.length && <p className="msg">설정에 맞는 소식이 없어요.</p>}
        {changed && !fresh && <Changed {...changed} />}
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
