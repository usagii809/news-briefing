import { kid, news } from "../lib/brief";
import { useNews } from "../lib/newsData";
import { useMine } from "../lib/store";
import type { Pick } from "../lib/types";
import { Card } from "../ui/Card";

export function SavedList({ onOpen }: { onOpen: (p: Pick, list: Pick[]) => void }) {
  const { days } = useNews();
  // 받아둔 날이면 고쳐진 내용으로, 아니면 스크랩할 때 담아둔 내용으로
  const list: Pick[] = Object.values(useMine().saved).sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((s) => ({ date: s.date, item: news(days.get(s.date)).find((i) => i.title === s.item.title) || s.item }));
  return (
    <div className="first">
      <h2>스크랩한 소식<small>{list.length}건</small></h2>
      {list.map((p) => <Card key={kid(p.date, p.item)} date={p.date} item={p.item} onOpen={() => onOpen(p, list)} showCat showDate />)}
      {!list.length && <p className="msg">아직 스크랩한 소식이 없어요. 기사에서 ‘스크랩’을 누르면 여기에 모여요.</p>}
    </div>
  );
}
