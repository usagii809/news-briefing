// 통합 검색. 브리핑의 돋보기를 누르면 열리고, 오늘 뉴스 · 지난 뉴스 · 용어집을 한 번에 찾아요
// 기사를 읽는 동안에도 App이 뒤에 숨겨만 둬서, 돌아오면 검색어와 보던 자리가 그대로예요
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { has, hidden, label, news, newsText, sortTerms, termText, wordsOf } from "../lib/brief";
import { loadAll, useNews } from "../lib/newsData";
import { useMine } from "../lib/store";
import type { Pick, Term } from "../lib/types";
import { Card, TermCard } from "../ui/Card";
import { Glass } from "../ui/Glass";

/** 한 번에 그리는 뉴스 (몇 년치가 쌓여도 느려지지 않게) */
const PAGE = 100;

export function Search({ list, onOpen, onBack }: { list: Term[]; onOpen: (p: Pick, list: Pick[]) => void; onBack: () => void }) {
  const { index, days, full } = useNews(), { hide } = useMine();
  const [q, setQ] = useState(""), [side, setSide] = useState<"" | "news" | "terms">(""), [max, setMax] = useState(PAGE), [failed, setFailed] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const key = wordsOf(useDeferredValue(q)).join(" ");

  // 열자마자 지난 뉴스를 받아둬요. 못 받았으면 글자를 칠 때 다시 해봐요
  useEffect(() => { let on = true; void loadAll().then((ok) => { if (on) setFailed(!ok); }); return () => { on = false; }; }, [index, q]);

  const found = useMemo(() => {
    const w = wordsOf(key);
    return w.length ? (index?.days || []).flatMap(({ date }) => news(days.get(date)).filter((i) => !hidden(i, hide) && has(newsText(i), w)).map((item) => ({ date, item }))) : [];
  }, [index, days, hide, key]);
  const terms = useMemo(() => {
    const w = wordsOf(key);
    return w.length ? sortTerms(list.filter((t) => has(termText(t), w)), "recent", () => 0) : [];
  }, [list, key]);

  // 고르기 전에는 뉴스부터. 다 찾아봐도 뉴스가 없고 용어만 있으면 용어를 보여줘요
  const at = side || ((full || failed) && !found.length && terms.length ? "terms" : "news");
  const shown = found.slice(0, max);
  const note = full ? "" : failed ? "지난 뉴스 일부를 불러오지 못했어요." : "지난 뉴스를 더 불러오며 찾고 있어요.";
  const type = (v: string) => { setQ(v); setMax(PAGE); scrollTo(0, 0); };
  const pick = (to: "news" | "terms") => { setSide(to); scrollTo(0, 0); };
  return (
    <>
      <div className="abar"><div className="wrap">
        <button className="shut-find" aria-label="검색 닫기" onClick={onBack} />
        <form role="search" onSubmit={(e) => { e.preventDefault(); box.current?.blur(); }}>
          <Glass />
          <input id="q" ref={box} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} value={q} onChange={(e) => type(e.target.value)} placeholder="뉴스 · 용어 검색" aria-label="뉴스와 용어 검색" />
          {q && <button type="button" className="x" aria-label="검색어 지우기" onClick={() => { type(""); setSide(""); box.current?.focus(); }} />}
        </form>
      </div></div>
      {/* 결과를 밀면 휴대폰 자판을 내려요 */}
      <main className="wrap find" onTouchMove={() => box.current?.blur()}>
        {!key ? <p className="note">오늘 뉴스, 지난 뉴스, 용어집에서 찾아요.</p> : (
          <>
            <div className="two">
              <button aria-pressed={at === "news"} onClick={() => pick("news")}>뉴스 {found.length.toLocaleString()}</button>
              <button aria-pressed={at === "terms"} onClick={() => pick("terms")}>용어 {terms.length.toLocaleString()}</button>
            </div>
            {at === "news" ? (
              <>
                {note && <p className="note" role="status">{note}</p>}
                {[...new Set(shown.map((x) => x.date))].map((d) => (
                  <section key={d}>
                    <h2>{label(d, true)}</h2>
                    {shown.filter((x) => x.date === d).map((x) => <Card key={x.item.title} date={d} item={x.item} onOpen={() => onOpen(x, found)} showCat />)}
                  </section>
                ))}
                {found.length > max && <button style={{ marginTop: 20 }} onClick={() => setMax(max + PAGE)}>더 보기</button>}
                {!found.length && !note && <p className="msg">맞는 뉴스가 없어요. 다른 단어로 찾아보세요.</p>}
              </>
            ) : (
              <>
                {terms.map((t) => <TermCard key={t.name} date={t.date} item={t} count={t.n ? `기사 ${t.n.toLocaleString()}` : undefined} />)}
                {!terms.length && <p className="msg">맞는 용어가 없어요. 다른 단어로 찾아보세요.</p>}
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
