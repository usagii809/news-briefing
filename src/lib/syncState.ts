// 로그인 상태 · 아직 못 올린 것. Firebase 코드(sync.ts)는 커서 로그인한 기기만 나중에 불러와요
import { useSyncExternalStore } from "react";
import { hasStored, onLocalChange } from "./store";
import { diff, type Dirty } from "./syncCore";

const KEY = "news-briefing:sync";

export interface Meta {
  /** 로그인해 뒀는지 */
  on: boolean;
  /** 처음 맞추기를 끝낸 계정. 로그아웃해도 남겨요: 다시 로그인할 때 옛 기록이 다른 기기에서 지운 걸 되살리지 않게 */
  uid?: string;
  /** 아직 못 올린 것 → 바뀐 순번 (올리는 사이 또 바뀌면 순번이 달라서 다시 올라가요) */
  dirty: Dirty;
  /** 서버에서 마지막으로 받은 수정 시각 (ms) */
  cursor: number;
}
const EMPTY: Meta = { on: false, dirty: {}, cursor: 0 };

/** 다른 탭에서도 바꿔서 늘 저장된 것을 읽어요 */
function load(): Meta | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<Meta> | null;
    if (!v || typeof v !== "object") return null;
    const dirty = v.dirty && typeof v.dirty === "object" ? v.dirty : {};
    return { on: v.on === true, uid: typeof v.uid === "string" ? v.uid : undefined, dirty, cursor: Number(v.cursor) || 0 };
  } catch { return null; }
}
let meta = load() || EMPTY;
// 이 기기 기록이 사라졌거나 깨졌으면 처음부터 다시 맞춰요
if (meta.uid && !hasStored()) meta = { ...EMPTY, on: meta.on };

export const getMeta = () => meta;
/** 저장 공간이 없어서 못 적었어요. 그동안은 저장된 옛 것 대신 지금 것을 이어 써요 */
let stuck = false;
export function setMeta(f: (m: Meta) => Meta) {
  meta = f((meta.uid && !stuck && load()) || meta);
  try { localStorage.setItem(KEY, JSON.stringify(meta)); stuck = false; } catch { stuck = true; }
  publish({ on: meta.on });
}

let seq = Date.now();
let timer: ReturnType<typeof setTimeout> | undefined;
// 로그아웃한 동안 바꾼 것도 적어둬요. 다시 로그인하면 올라가요
onLocalChange((prev, next) => {
  if (!meta.uid) return;
  const keys = diff(prev, next);
  if (!keys.length) return;
  const s = ++seq;
  setMeta((m) => ({ ...m, dirty: { ...m.dirty, ...Object.fromEntries(keys.map((k) => [k, s])) } }));
  clearTimeout(timer);
  timer = setTimeout(() => syncNow(), 1500);
});

/** out: 로그인 전 · busy: 맞추는 중 · ok: 맞춰졌어요 · offline: 인터넷 없음 · expired: 다시 로그인해야 해요 */
export interface SyncView { on: boolean; status: "out" | "busy" | "ok" | "offline" | "expired" | "error"; email?: string; at?: number; error?: string }
let view: SyncView = { on: meta.on, status: meta.on ? "busy" : "out" };
const subs = new Set<() => void>();
export function publish(p: Partial<SyncView>) {
  view = { ...view, ...p };
  subs.forEach((f) => f());
}
export const useSync = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => view);

type Mod = typeof import("./sync");
let mod: Promise<Mod> | null = null;
const code = (): Promise<Mod> => (mod ??= import("./sync").catch((e: unknown) => { mod = null; throw e; }));

/** 로그인해 뒀으면 올리고 받아요. show: 버튼을 눌렀을 때만 "맞추는 중" (1분마다 글자가 깜빡이지 않게) */
export function syncNow(show = false) {
  if (!meta.on) return;
  if (show) publish({ status: "busy" });
  if (!navigator.onLine) { publish({ status: "offline" }); return; }
  code().then((m) => m.sync()).catch(() => publish({ status: "error", error: "연동 기능을 불러오지 못했어요. 앱을 다시 열어주세요." }));
}

/** 앱을 열 때 한 번. 그 뒤로는 다시 볼 때 · 인터넷이 이어질 때 · 보고 있는 동안 1분마다 */
export function startSync() {
  syncNow();
  // 화면을 끌 때도: 막 바꾼 걸 바로 올려요 (아이폰은 앱을 닫으면 곧 멈춰요)
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" || Object.keys(meta.dirty).length) syncNow(); });
  addEventListener("online", () => syncNow());
  addEventListener("offline", () => { if (meta.on) publish({ status: "offline" }); });
  // 다른 탭에서 로그인 · 로그아웃하면 따라가요
  addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    const was = meta.on;
    meta = load() || EMPTY;
    if (meta.on !== was) { publish({ on: meta.on, status: meta.on ? "busy" : "out", email: undefined }); syncNow(); }
  });
  setInterval(() => { if (document.visibilityState === "visible") syncNow(); }, 60_000);
}

const failed = () => "로그인 기능을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.";
/** 잘 되면 null, 안 되면 보여줄 말 */
export const signIn = (email: string, password: string): Promise<string | null> => code().then((m) => m.signIn(email, password), failed);
export const resetPassword = (email: string): Promise<string> => code().then((m) => m.resetPassword(email), failed);
/** 로그아웃. 이 기기 기록은 그대로 남아요 */
export async function signOut() {
  setMeta((m) => ({ ...m, on: false, cursor: 0 }));
  publish({ status: "out", email: undefined, error: undefined, at: undefined });
  await code().then((m) => m.signOut()).catch(() => { /* 다음에 로그인할 때 바뀌어요 */ });
}
