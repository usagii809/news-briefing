// 용어에 점선 긋기와 뜻 창. 기사 · 용어집 · 뜻 창 안에서 같이 써요
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { fullTitle, kid, label, linkTerms, trailTo, type Bit, type Key } from "../lib/brief";
import { loadSeen } from "../lib/newsData";
import { toggleKnown, useMine } from "../lib/store";
import type { Item, Seen, Term } from "../lib/types";
import { closeSheet, openSheet, toast } from "./overlay";

/** 용어 찾는 말 전부. App이 한 번 만들어 넣어요 */
export const Keys = createContext<Key[]>([]);

/** 용어가 나온 뉴스 열기. App이 넣어요 */
export const OpenSeen = createContext<(s: Seen) => void>(() => {});

/** 한 번에 보여주는 뉴스 수. "더 보기"를 누를 때마다 이만큼 더 */
const PAGE = 20;

/** "관련 기사 12건". 누르면 그 기사들이 펼쳐져요. children: 같은 줄 앞에 두는 버튼 (용어집의 "알아요") */
export function SeenNews({ name, children }: { name: string; children?: ReactNode }) {
  const keys = useContext(Keys), open = useContext(OpenSeen);
  const t = useMemo(() => keys.find(([, x]) => x.name === name)?.[1], [keys, name]);
  const [list, setList] = useState<Seen[] | null>(null), [max, setMax] = useState(PAGE), [busy, setBusy] = useState(false);
  if (!t?.n) return children ? <div className="act">{children}</div> : null;
  const toggle = async () => {
    if (list) { setList(null); setMax(PAGE); return; }
    setBusy(true);
    try { setList(await loadSeen(t)); } catch { toast("기사 목록을 불러오지 못했어요."); }
    setBusy(false);
  };
  return (
    <div className="seen">
      <div className="act">
        {children}
        <button className="count" aria-expanded={!!list} disabled={busy} onClick={() => void toggle()}>관련 기사 {t.n.toLocaleString()}건</button>
      </div>
      {list?.slice(0, max).map((s) => (
        <a className="hit" key={`${s.date}/${kid(s.date, s)}`} href={`#${s.date}/${kid(s.date, s)}`} onClick={(e) => { e.preventDefault(); closeSheet(); open(s); }}>
          <span>{s.title}<small>{label(s.date)}</small></span>
        </a>
      ))}
      {list && list.length > max && <button className="rest" onClick={() => setMax(max + PAGE)}>{list.length - max}개 더 보기</button>}
    </div>
  );
}

/** 용어에 점선을 그은 글. 누르면 뜻이 나와요. trail: 뜻 창 안이면 지금까지 눌러 온 용어.
    button은 글자 사이에서 줄이 안 바뀌어 오른쪽이 비어서 span으로 그려요 */
export const Text = ({ bits, trail = [] }: { bits: Bit[]; trail?: Term[] }) => (
  <>{bits.map((x, n) => {
    if (typeof x === "string") return x;
    const show = () => showTerm(trailTo(trail, x.term));
    return <span key={n} role="button" tabIndex={0} className="term" aria-haspopup="dialog" onClick={show} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(); } }}>{x.text}</span>;
  })}</>
);

/** 용어 설명: 읽는 법 · 뜻 · 알아두면 좋은 점. 설명 안의 다른 용어도 눌러요 (자기 자신과 아는 용어는 빼고). children: 나온 기사와 같은 줄에 두는 버튼 */
export function TermBody({ item: t, name, trail, children }: { item: Item; name: string; trail?: Term[]; children?: ReactNode }) {
  const keys = useContext(Keys), { known } = useMine();
  const [body, why] = useMemo(() => {
    const used = new Set([name]);
    return [linkTerms(t.body, keys, used, known, t.terms), linkTerms(t.why || "", keys, used, known, t.terms)];
  }, [t, name, keys, known]);
  return (
    <>
      {t.say && <p className="note">읽는 법: {t.say}</p>}
      <p><Text bits={body} trail={trail} /></p>
      {t.why && <p className="why"><b>알아두면 좋은 점</b><Text bits={why} trail={trail} /></p>}
      <SeenNews key={name} name={name}>{children}</SeenNews>
    </>
  );
}

/** 뜻 창. 창을 겹치지 않고 내용만 바꿔요. trail의 마지막이 지금 용어 */
function showTerm(trail: Term[]) {
  const t = trail[trail.length - 1], before = trail.slice(0, -1), last = before[before.length - 1];
  const back = last && (() => showTerm(before));
  const know = () => {
    if (back) back(); else closeSheet();
    toast(toggleKnown(t.name) ? `‘${t.name}’ 용어를 아는 용어로 옮겼어요.` : "이 기기에 저장하지 못했어요.");
  };
  openSheet(fullTitle(t), <TermBody item={t} name={t.name} trail={trail} />, { name: "알아요", run: know }, back && { name: last.name, run: back }, true);
}
