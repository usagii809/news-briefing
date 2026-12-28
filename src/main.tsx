import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { leaveOldDay } from "./lib/newDay";
import { startNews } from "./lib/newsData";
import { startSync } from "./lib/syncState";
import { SW_READY, boot } from "./lib/version";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import "./index.css";
import { registerSW } from "virtual:pwa-register";

// 어제 보던 화면이 되살아난 것이면 첫 화면부터 (주소를 읽기 전에)
leaveOldDay();
const news = startNews();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>
);

// 새 버전 확인과 뉴스 받기가 둘 다 끝날 때까지 로딩 화면을 보여줘요
void boot(news);
// 로그인해 둔 기기면 다른 기기와 맞춰요
startSync();

// 새 버전이 배포되면 받아둬요. 새로고침은 여기서 하지 않고 version.ts가 정해요 (읽는 중에 화면이 바뀌지 않게)
registerSW({
  immediate: true,
  onNeedReload: () => window.dispatchEvent(new Event(SW_READY)),
  onRegisteredSW(_url, r) {
    if (!r) return;
    const check = () => { void r.update().catch(() => { /* 오프라인이면 다음에 */ }); };
    setInterval(check, 30 * 60_000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
  }
});
