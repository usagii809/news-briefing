// 기사 화면. 목록에서 누르면 이 기사만 보여줘요
import { useEffect, useMemo, useRef } from "react";
import { DAY, briefOf, kid, label, linkTerms, type Bit, type Key } from "../lib/brief";
import { markRead, toggleKnown, toggleSaved, useMine } from "../lib/store";
import type { Item, Pick, Term } from "../lib/types";
import { askHide } from "../ui/hide";
import { closeSheet, openSheet, toast } from "../ui/overlay";

let warned = false;
/** 읽음을 적지 못하는 화면이면 한 번만 알려줘요 */
export const noteRead = (date: string, items: Item[]) => {
  if (!markRead(date, items) && !warned) { warned = true; toast("이 화면에서는 읽음과 스크랩 기록이 남지 않아요."); }
};

const know = (t: Term) => {
  closeSheet();
  toast(toggleKnown(t.name) ? `‘${t.name}’ 용어를 아는 용어로 옮겼어요.` : "이 기기에 저장하지 못했어요.");
};
const showTerm = (t: Term) => openSheet(t.title, (
  <>{t.hanja && <p className="note">한자: {t.hanja}</p>}{t.say && <p className="note">읽는 법: {t.say}</p>}<p>{t.body}</p>{t.why && <p className="why"><b>알아두면 좋은 점</b>{t.why}</p>}</>
), { name: "알아요", run: () => know(t) });

/** 용어에 점선을 그은 글. 누르면 뜻이 나와요 */
const Text = ({ bits }: { bits: Bit[] }) => (
  <>{bits.map((x, n) => (typeof x === "string" ? x : <button key={n} type="button" className="term" aria-haspopup="dialog" onClick={() => showTerm(x.term)}>{x.text}</button>))}</>
);

export function Article({ date, item: i, keys, next, place, onNext, onBack }: { date: string; item: Item; keys: Key[]; next?: Pick; place: string; onNext: (p: Pick) => void; onBack: () => void }) {
  const mine = useMine(), id = kid(date, i), saved = !!mine.saved[id];
  // 점선은 기사 하나에서 처음 나올 때만. 배경은 접혀 있어서 따로 세요
  const text = useMemo(() => {
    const used = new Set<string>(), link = (s = "", seen = used) => linkTerms(s, keys, seen, mine.known);
    return { lead: link(briefOf(i)), body: link(i.body), why: link(i.why), unv: link(i.unverified), bg: link(i.bg, new Set()) };
  }, [i, keys, mine.known]);
  const title = useRef<HTMLHeadingElement>(null);
  // 새 기사가 열리면 맨 위에서 시작하고, 읽음으로 적어요
  useEffect(() => { scrollTo(0, 0); title.current?.focus({ preventScroll: true }); noteRead(date, [i]); }, [id]);
  const save = () => {
    const { on, ok } = toggleSaved(date, i);
    toast(!ok ? "이 기기에 저장하지 못했어요." : on ? "스크랩했어요." : "스크랩을 취소했어요.");
  };
  return (
    <>
      <ArticleBar onBack={onBack} place={place} />
      <main className="wrap art">
        <article>
          <b className="cat">{i.cat}</b>
          <h1 ref={title} tabIndex={-1}>{i.title}</h1>
          <div className="meta">
            {i.source && <span>{i.source}</span>}
            {i.kind && <span>{i.kind}</span>}
            {DAY.test(i.published || "") && <span>{label(i.published!).replace(/ \S+요일$/, "")} 발행</span>}
          </div>
          <p className="lead"><Text bits={text.lead} /></p>
          {i.bg && <details key={id} className="bg"><summary>배경부터 보기</summary><p><Text bits={text.bg} /></p></details>}
          <div className="full">
            <p><Text bits={text.body} /></p>
            {i.why && <p className="why"><b>눈여겨볼 점</b><Text bits={text.why} /></p>}
            {i.unverified && <p className="unv"><b>확인되지 않은 점</b><Text bits={text.unv} /></p>}
            <div className="act">
              {/^https:\/\//.test(i.url || "") && <a href={i.url} target="_blank" rel="noopener noreferrer">원문 보기</a>}
              <button aria-pressed={saved} onClick={save}>{saved ? "스크랩함" : "스크랩"}</button>
              <button onClick={() => askHide(i)}>이 주제 숨기기</button>
            </div>
          </div>
        </article>
        {next
          ? <button className="next" onClick={() => onNext(next)}><small>다음 뉴스</small><b>{next.item.title}</b></button>
          : <button className="next" onClick={onBack}><small>마지막 소식이에요</small><b>목록으로 돌아가기</b></button>}
      </main>
    </>
  );
}

export const ArticleBar = ({ onBack, place }: { onBack: () => void; place?: string }) => (
  <div className="abar"><div className="wrap"><button onClick={onBack}>목록</button>{place && <span>{place}</span>}</div></div>
);
