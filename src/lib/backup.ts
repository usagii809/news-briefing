import { dayOf } from "./brief";
import { getNews, loadAll } from "./newsData";
import { getMine } from "./store";

/** 모든 브리핑과 이 기기 기록을 파일 하나로. 며칠치인지 돌려주고, 전부 못 받았으면 null */
export async function downloadBackup(): Promise<number | null> {
  if (!(await loadAll())) return null;
  const briefings = [...getNews().days.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
  const m = getMine();
  const text = JSON.stringify({ version: 3, briefings, saved: Object.values(m.saved), read: m.read, hide: m.hide, order: m.order, known: m.known, size: m.size, city: m.city }, null, 1);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = `news-backup-${dayOf(new Date())}.json`;
  a.click();
  // 바로 지우면 사파리가 파일을 못 받을 때가 있어요
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return briefings.length;
}
