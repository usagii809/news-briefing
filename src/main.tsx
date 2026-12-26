import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { startNews } from "./lib/newsData";
import { APP_VERSION, SW_READY, takeJustUpdated } from "./lib/version";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { toast } from "./ui/overlay";
import "./index.css";
import { registerSW } from "virtual:pwa-register";

startNews();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>
);

// 방금 새 버전으로 바뀌어 열린 거면 한 번 알려줘요 (화면이 뜬 뒤에 · 하루살이와 같은 문구)
const done = takeJustUpdated();
if (done) setTimeout(() => toast(`${APP_VERSION}로 ${done.auto ? "자동 " : ""}업데이트됐어요.`), 700);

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
