// 새 버전 확인 · 자동 업데이트
//
// 왜: 아이폰 홈 화면 앱은 서비스 워커 업데이트를 Safari가 알아서 할 때까지 기다려서,
//     배포해도 예전 버전에 몇 시간씩 머물렀어요.
// 그래서: 배포할 때 version.json을 같이 올리고(vite.config.ts), 앱을 열 때 · 다시 볼 때마다 캐시 없이 읽어서
//     새 버전이면 로딩 화면(splash.ts)을 띄운 채 서비스 워커를 새로 받고 새로고침해요.
//     확인이 3초를 넘거나, 못 받거나, 받는 데 10초가 넘으면 지금 버전을 그대로 쓰고 "설정"에 빨간 점만 남겨요
import { useEffect, useRef, useSyncExternalStore } from "react";
import { splash } from "./splash";

export const APP_VERSION: string = __APP_VERSION__;
export const APP_BUILT_AT: number = __APP_BUILT_AT__;

export interface ServerVersion { version: string; builtAt: number }

/** 서버에 올라간 최신 버전 (캐시 없이). 못 가져오면 null */
export async function fetchServerVersion(): Promise<ServerVersion | null> {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const v = (await res.json()) as Partial<ServerVersion> | null;
    return typeof v?.version === "string" ? { version: v.version, builtAt: Number(v.builtAt) || 0 } : null;
  } catch {
    return null;
  }
}

/** 서버 버전이 지금 것보다 새로운지 (번호가 다르고 더 늦게 만든 것) */
export const isNewer = (server: ServerVersion | null, mine = { version: APP_VERSION, builtAt: APP_BUILT_AT }) =>
  !!server && server.version !== mine.version && server.builtAt > mine.builtAt;

/** 새 서비스 워커가 켜졌어요 (main.tsx가 알려줘요) */
export const SW_READY = "news-briefing:sw-ready";

const JUST_UPDATED = "news-briefing:justUpdated"; // index.html이 읽고 지워요
const TRIED = "news-briefing:autoUpdateTried";

/** 새 버전 확인을 기다리는 시간. 넘으면 앱을 열고, 늦게 온 답은 빨간 점으로만 */
export const CHECK_TIMEOUT = 3_000;
/** 새 버전을 받는 데 기다리는 시간 */
export const UPDATE_TIMEOUT = 10_000;
/** 열 때 뉴스를 기다리는 시간. 넘으면 앱을 열고 화면 안에서 이어 불러와요 */
export const DATA_TIMEOUT = 10_000;

/** ms 안에 안 끝나거나 실패하면 null */
function within<T>(p: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p.catch(() => null), new Promise<null>((done) => { timer = setTimeout(() => done(null), ms); })])
    .finally(() => clearTimeout(timer));
}

/** 글자를 쓰는 중이거나 창이 열려 있어요: 업데이트하지 않아요 */
export const writing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "") || !!document.querySelector("dialog[open]");

let newer: string | null = null, booting = false, updating = false;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const newerVersion = () => newer;

/** 서버를 보고 새 버전 번호를 적어둬요 (빨간 점). 새 버전이 없거나 확인하지 못했으면 null */
async function look(): Promise<string | null> {
  if (!navigator.onLine) return null;
  const v = await fetchServerVersion();
  if (!v) return null;
  newer = isNewer(v) ? v.version : null;
  subs.forEach((f) => f());
  return newer;
}

/** 새로고침하면 정말 다른 버전이 열리는지. 새로고침 때 열릴 index.html을 미리 봐요 (서비스 워커가 있으면 받아둔 것) */
async function nextIsNew(): Promise<boolean> {
  const html = await (await fetch("./index.html", { cache: "no-store" })).text();
  const v = /name="app-version" content="([^"]+)"/.exec(html)?.[1];
  return !!v && v !== APP_VERSION;
}

/** 새 서비스 워커를 받아서 켜요. 새로고침하면 새 버전이 열릴 때만 true (오류를 던지기도 해요) */
async function receive(): Promise<boolean> {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) {
    await reg.update();
    const sw = reg.installing || reg.waiting;
    if (sw) {
      const on = await new Promise<boolean>((done) => {
        // 다 받으면 "바로 켜기"를 보내요. 이미 받아둔 것에만 보내면, 막 받는 중일 때 옛 버전으로 다시 열려요
        const step = () => {
          if (sw.state === "installed") sw.postMessage({ type: "SKIP_WAITING" });
          if (sw.state === "activated") done(true);
          if (sw.state === "redundant") done(false); // 받다가 깨졌어요
        };
        sw.addEventListener("statechange", step);
        step();
      });
      if (!on) return false;
    }
  }
  return nextIsNew();
}

/**
 * 로딩 화면을 띄우고 새 버전을 받은 뒤 새로고침.
 * can()이 false면 시작도 안 해요. 실패하거나 10초가 넘으면 새로고침 없이 로딩 화면을 닫아요
 */
export async function updateToLatest(to: string, can: () => boolean) {
  if (updating || !can()) return;
  updating = true;
  // 한 번 해본 버전은 저절로 다시 하지 않아요 (못 받았으면 설정의 "지금 업데이트")
  try { sessionStorage.setItem(TRIED, to); } catch { /* 괜찮아요 */ }
  splash("update");
  if ((await within(receive(), UPDATE_TIMEOUT)) && can()) {
    try { sessionStorage.setItem(JUST_UPDATED, to); } catch { /* 못 적으면 부제목만 원래대로 보여요 */ }
    location.reload();
    return; // 새로 열릴 때까지 로딩 화면을 그대로 둬요
  }
  updating = false;
  splash(booting ? "load" : "off");
}

/** 새 버전이면 바꿔요. 3초 안에 확인됐고, 이번에 처음 해보는 버전일 때만 */
async function auto(can: () => boolean) {
  const to = await within(look(), CHECK_TIMEOUT);
  let tried = "";
  try { tried = sessionStorage.getItem(TRIED) || ""; } catch { /* 괜찮아요 */ }
  if (to && to !== tried) await updateToLatest(to, can);
}

/** 앱을 열 때: 새 버전 확인과 뉴스(news)가 둘 다 끝나면 로딩 화면을 닫아요 */
export async function boot(news: Promise<unknown>) {
  booting = true;
  document.getElementById("root")!.inert = true;
  const ready = within(news, DATA_TIMEOUT);
  await auto(() => !writing());
  if (updating) return; // 새로고침하는 중
  await ready;
  booting = false;
  if (!updating) splash("off");
}

/**
 * 새 버전 번호 (없으면 null).
 * 앱을 다시 볼 때는 canAuto()면 바로 바꾸고, 30분마다 확인은 점만 (쓰는 도중에 새로고침하지 않게)
 */
export function useNewer(canAuto: () => boolean): string | null {
  const can = useRef(canAuto);
  can.current = canAuto;
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible" && !booting && !updating) void auto(() => can.current()); };
    const onReady = () => { void look(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(SW_READY, onReady);
    const timer = window.setInterval(onReady, 30 * 60_000);
    return () => { document.removeEventListener("visibilitychange", onVisible); window.removeEventListener(SW_READY, onReady); window.clearInterval(timer); };
  }, []);
  return useSyncExternalStore(subscribe, newerVersion);
}
