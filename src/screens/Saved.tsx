import { kid, news, type Key } from "../lib/brief";
import { useNews } from "../lib/newsData";
import { useMine } from "../lib/store";
import { Card } from "../ui/Card";

export function SavedList({ keys }: { keys: Key[] }) {
  const { days } = useNews();
  const list = Object.values(useMine().saved).sort((a, b) => (a.at < b.at ? 1 : -1));
  return (
    <div className="first">
      <h2>스크랩한 소식<small>{list.length}건</small></h2>
      {/* 받아둔 날이면 고쳐진 내용으로, 아니면 스크랩할 때 담아둔 내용으로 */}
      {list.map((s) => <Card key={kid(s.date, s.item)} date={s.date} item={news(days.get(s.date)).find((i) => i.title === s.item.title) || s.item} keys={keys} showCat showDate />)}
      {!list.length && <p className="msg">아직 스크랩한 소식이 없어요. 기사를 펼친 뒤 ‘스크랩’을 누르면 여기에 모여요.</p>}
    </div>
  );
}
