// 기사 화면. 목록에서 누르면 이 기사만 보여줘요
import { Fragment, useContext, useEffect, useMemo, useRef } from "react";
import { parasOf } from "../../scripts/figs.mjs";
import { DAY, briefOf, hidden, kid, label, linkTerms, type Key } from "../lib/brief";
import { markRead, toggleSaved, useMine } from "../lib/store";
import type { Fig, Item, Pick, Seen } from "../lib/types";
import { Figure } from "../ui/Figure";
import { askHide } from "../ui/hide";
import { toast } from "../ui/overlay";
import { OpenSeen, Text } from "../ui/term";

let warned = false;
/** 읽음을 적지 못하는 화면이면 한 번만 알려줘요 */
export const noteRead = (date: string, items: Item[]) => {
  if (!markRead(date, items) && !warned) { warned = true; toast("이 화면에서는 읽음과 스크랩 기록이 남지 않아요."); }
};

export function Article({ date, item: i, rel, keys, next, place, onNext, onBack }: { date: string; item: Item; rel?: Seen[]; keys: Key[]; next?: Pick; place: string; onNext: (p: Pick) => void; onBack: () => void }) {
  const mine = useMine(), id = kid(date, i), saved = !!mine.saved[id];
  // 점선은 기사 하나에서 처음 나올 때만. 배경은 접혀 있어서 따로 세요
  const text = useMemo(() => {
    const used = new Set<string>(), link = (s = "", seen = used) => linkTerms(s, keys, seen, mine.known, i.terms);
    return { lead: link(briefOf(i)), body: partsOf(i).map((p) => ({ bits: link(p.text), figs: p.figs })), why: link(i.why), unv: link(i.unverified), bg: link(i.bg, new Set()) };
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
            {DAY.test(i.published || "") && <span>{short(i.published!)} 발행</span>}
          </div>
          <p className="lead"><Text bits={text.lead} /></p>
          {i.bg && <details key={id} className="bg"><summary>배경지식</summary><p><Text bits={text.bg} /></p></details>}
          <div className="full">
            {text.body.map((p, n) => <Fragment key={n}><p><Text bits={p.bits} /></p>{p.figs.map((f) => <Figure key={f.title} fig={f} />)}</Fragment>)}
            {i.why && <p className="why"><b>눈여겨볼 점</b><Text bits={text.why} /></p>}
            {i.unverified && <p className="unv"><b>확인되지 않은 점</b><Text bits={text.unv} /></p>}
            <div className="act">
              {/^https:\/\//.test(i.url || "") && <a href={i.url} target="_blank" rel="noopener noreferrer">원문 보기</a>}
              <button aria-pressed={saved} onClick={save}>{saved ? "스크랩함" : "스크랩"}</button>
              <button onClick={() => askHide(i)}>이 주제 숨기기</button>
            </div>
          </div>
          <Related date={date} list={rel} />
        </article>
        {next
          ? <button className="next" onClick={() => onNext(next)}><small>다음 뉴스</small><b>{next.item.title}</b></button>
          : <button className="next" onClick={onBack}><small>마지막 소식이에요</small><b>목록으로 돌아가기</b></button>}
      </main>
    </>
  );
}

/** 그림이 들어갈 자리에서만 본문을 나눠요 */
function partsOf(i: Item): { text: string; figs: Fig[] }[] {
  const out: { text: string; figs: Fig[] }[] = [], paras = parasOf(i.body);
  let from = 0;
  paras.forEach((_, k) => {
    const last = k === paras.length - 1, figs = (i.figs || []).filter((f) => f.after === k + 1 || (last && f.after > k + 1));
    if (figs.length || last) { out.push({ text: paras.slice(from, k + 1).join("\n\n"), figs }); from = k + 1; }
  });
  return out;
}

const short = (date: string) => label(date).replace(/ \S+요일$/, "");

/** 기사 맨 아래에 작게: 같은 사건의 이전 · 후속 기사. 숨긴 주제는 빼요 */
function Related({ date, list }: { date: string; list?: Seen[] }) {
  const open = useContext(OpenSeen), { hide } = useMine();
  const show = (list || []).filter((s) => !hidden({ cat: "", body: "", title: s.title }, hide));
  if (!show.length) return null;
  return (
    <section className="rel" aria-label="이어진 소식">
      <b>이어진 소식</b>
      {show.map((s) => (
        <a key={`${s.date}/${s.title}`} href={`#${s.date}/${kid(s.date, s)}`} onClick={(e) => { e.preventDefault(); open(s); }}>
          <span>{s.title}<small>{s.date > date ? "후속 · " : s.date < date ? "이전 · " : ""}{short(s.date)}</small></span>
        </a>
      ))}
    </section>
  );
}

export const ArticleBar = ({ onBack, place }: { onBack: () => void; place?: string }) => (
  <div className="abar"><div className="wrap"><button onClick={onBack}>목록</button>{place && <span>{place}</span>}</div></div>
);
