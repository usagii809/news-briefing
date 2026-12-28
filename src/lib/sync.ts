// Firebase 로그인 · Firestore와 주고받기. 하루살이와 같은 프로젝트 · 같은 계정을 써요 (docs/decisions.md)
//
// 1. 이 기기에서 이 계정이 처음이면: 서버 것을 다 받아 이 기기 것과 합쳐요 (link)
// 2. 그 뒤로는: 바꾼 것만 올리고(push), 지난번 뒤로 바뀐 것만 받아요(pull)
import { initializeApp } from "firebase/app";
import { browserLocalPersistence, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut as leave } from "firebase/auth";
import { Timestamp, arrayRemove, arrayUnion, collection, doc, getDocs, getFirestore, query, serverTimestamp, where, writeBatch } from "firebase/firestore/lite";
import { applyRemote, getMine } from "./store";
import { keysOf, merge, writesOf, type RemoteDoc, type Write } from "./syncCore";
import { getMeta, publish, setMeta } from "./syncState";

// 비밀이 아닌 값이에요. 기록은 로그인과 Firestore 보안 규칙이 지켜요 (하루살이 레포의 firestore.rules)
// 이름("news")을 붙여서 로그인 상태가 하루살이와 따로 저장돼요: 주소가 같은 usagii809.github.io라서, 안 붙이면 한쪽 로그아웃이 다른 쪽도 로그아웃시켜요
const app = initializeApp({
  apiKey: "AIzaSyCs-kiVrjh6kETzh2-jewYSXGkf-0cnVio",
  authDomain: "harusari-b9262.firebaseapp.com",
  projectId: "harusari-b9262",
  storageBucket: "harusari-b9262.firebasestorage.app",
  messagingSenderId: "824710936507",
  appId: "1:824710936507:web:700cd6265ddf5817f6369e"
}, "news");
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const db = getFirestore(app);

/** 받을 때 조금 앞에서부터 (시각이 살짝 어긋나도 놓치지 않게) */
const MARGIN = 10_000;
/** 답이 없으면 그만 기다려요. 앱이 잠들며 멈춘 요청이 다음 연동을 막지 않게 */
const WAIT = 20_000;
/** 한 번에 쓸 수 있는 수(500)보다 적게. 한 문서에 두 번 쓸 때가 있어요 */
const CHUNK = 200;

function within<T>(p: Promise<T>): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<T>((_, no) => { t = setTimeout(() => no({ code: "unavailable" }), WAIT); })]).finally(() => clearTimeout(t));
}
const box = (uid: string) => collection(db, "users", uid, "news");

async function pull(uid: string, since: number): Promise<{ docs: RemoteDoc[]; cursor: number }> {
  const snap = await within(getDocs(since ? query(box(uid), where("u", ">", Timestamp.fromMillis(since - MARGIN))) : box(uid)));
  let cursor = since;
  const docs = snap.docs.map((d) => {
    const data = d.data();
    if (data.u instanceof Timestamp) cursor = Math.max(cursor, data.u.toMillis());
    return { id: d.id, data };
  });
  return { docs, cursor };
}

async function push(uid: string, writes: Write[]) {
  for (let i = 0; i < writes.length; i += CHUNK) {
    const batch = writeBatch(db);
    for (const w of writes.slice(i, i + CHUNK)) {
      const ref = doc(box(uid), w.id), u = serverTimestamp();
      const put = (lists: Record<string, string[]>, how: typeof arrayUnion) =>
        batch.set(ref, { ...Object.fromEntries(Object.entries(lists).map(([f, v]) => [f, how(...v)])), u }, { merge: true });
      if (w.add) put(w.add, arrayUnion);
      if (w.del) put(w.del, arrayRemove);
      if (w.set) batch.set(ref, { ...w.set, u }, { merge: true });
    }
    await within(batch.commit());
  }
}

const FULL = { code: "full" };

async function once() {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) { if (getMeta().on) publish({ status: "expired" }); return; }
  const uid = user.uid;
  publish({ email: user.email ?? undefined });
  if (getMeta().uid !== uid) {
    publish({ status: "busy" });
    const got = await pull(uid, 0);
    if (auth.currentUser?.uid !== uid) return; // 그 사이에 로그아웃
    // 이 기기 것은 모두 올릴 것으로. 분야 순서는 서버에 있으면 서버 것
    const order = got.docs.some((d) => d.id === "marks" && Array.isArray(d.data.order));
    const dirty = Object.fromEntries(keysOf(getMine()).filter((k) => k !== "order:" || !order).map((k) => [k, 1]));
    if (!applyRemote((m) => merge(m, got.docs, dirty))) throw FULL;
    setMeta((m) => ({ ...m, uid, dirty, cursor: got.cursor }));
  }
  const todo = Object.entries(getMeta().dirty);
  if (todo.length) {
    await push(uid, writesOf(todo.map(([k]) => k), getMine()));
    setMeta((m) => {
      const dirty = { ...m.dirty };
      for (const [k, s] of todo) if (dirty[k] === s) delete dirty[k];
      return { ...m, dirty };
    });
  }
  const got = await pull(uid, getMeta().cursor);
  if (auth.currentUser?.uid !== uid || !getMeta().on) return;
  if (got.docs.length && !applyRemote((m) => merge(m, got.docs, getMeta().dirty))) throw FULL;
  if (got.cursor !== getMeta().cursor) setMeta((m) => ({ ...m, cursor: got.cursor }));
  publish({ status: "ok", at: Date.now(), error: undefined });
}

let running: Promise<void> | null = null, again = false;
/** 한 번에 하나씩만 돌아요. 도는 중에 부르면 끝난 뒤 한 번 더 */
export function sync(): Promise<void> {
  if (running) { again = true; return running; }
  running = (async () => {
    do { again = false; await once(); } while (again);
  })().catch((e: unknown) => {
    if (!getMeta().on) return;
    if (codeOf(e) === "unavailable" || codeOf(e) === "auth/network-request-failed") publish({ status: "offline" });
    else publish({ status: "error", error: errorOf(e) });
  }).finally(() => { running = null; });
  return running;
}

// 다른 기기에서 비밀번호를 바꾸면 로그인이 풀려요
onAuthStateChanged(auth, (u) => { if (!u && getMeta().on) publish({ status: "expired" }); });

export async function signIn(email: string, password: string): Promise<string | null> {
  try { await signInWithEmailAndPassword(auth, email.trim(), password); } catch (e) { return loginError(e); }
  setMeta((m) => ({ ...m, on: true }));
  publish({ status: "busy", error: undefined });
  void sync();
  return null;
}
export async function resetPassword(email: string): Promise<string> {
  try { await sendPasswordResetEmail(auth, email.trim()); } catch (e) { return loginError(e); }
  return "비밀번호를 바꾸는 메일을 보냈어요. 안 보이면 스팸함도 확인해 주세요.";
}
export const signOut = () => leave(auth);

const codeOf = (e: unknown) => (typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "");
function loginError(e: unknown): string {
  switch (codeOf(e)) {
    case "auth/invalid-credential": case "auth/wrong-password": case "auth/user-not-found": return "이메일이나 비밀번호가 맞지 않아요.";
    case "auth/invalid-email": case "auth/missing-email": return "이메일을 다시 확인해 주세요.";
    case "auth/too-many-requests": return "너무 여러 번 시도했어요. 잠시 뒤에 다시 해주세요.";
    case "auth/network-request-failed": return "인터넷 연결을 확인해 주세요.";
    default: return `로그인하지 못했어요. (${codeOf(e) || "알 수 없는 문제"})`;
  }
}
function errorOf(e: unknown): string {
  switch (codeOf(e)) {
    case "full": return "저장 공간이 부족해서 맞추지 못했어요.";
    case "permission-denied": return "서버가 거절했어요. 보안 규칙을 확인해 주세요.";
    case "resource-exhausted": return "오늘 무료 사용량을 다 썼어요. 내일 다시 맞춰져요.";
    default: return `맞추지 못했어요. (${codeOf(e) || "알 수 없는 문제"})`;
  }
}
