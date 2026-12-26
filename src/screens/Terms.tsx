import type { Term } from "../lib/types";
import { TermCard } from "../ui/Card";

export function Terms({ list, q, onQ }: { list: Term[]; q: string; onQ: (q: string) => void }) {
  const w = q.trim().toLowerCase();
  const found = list.filter((t) => !w || `${t.title} ${t.body}`.toLowerCase().includes(w));
  return (
    <div className="first">
      <h2>용어집<small>{list.length}개</small></h2>
      <input id="tq" type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder="용어 검색" aria-label="용어 검색" />
      <div style={{ marginTop: 14 }}>
        {found.map((t) => <TermCard key={t.title} date={t.date} item={t} />)}
        {!found.length && <p className="msg">{w ? "맞는 용어가 없어요." : "아직 모인 용어가 없어요."}</p>}
      </div>
    </div>
  );
}
