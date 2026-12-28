// 설정의 "기기 연동" 칸
import { useState } from "react";
import { resetPassword, signIn, signOut, syncNow, useSync, type SyncView } from "../lib/syncState";
import { ask, toast } from "./overlay";

const time = (at: number) => new Date(at).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
const say = (s: SyncView) => s.status === "ok" && s.at ? `${time(s.at)}에 맞췄어요.`
  : s.status === "offline" ? "인터넷이 연결되면 맞출게요."
  : s.status === "error" ? s.error : "맞추는 중이에요.";

function Login({ onClose }: { onClose?: () => void }) {
  const [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const run = async (f: () => Promise<string | null>) => { setBusy(true); setMsg(""); setMsg((await f()) || ""); setBusy(false); };
  return (
    <form className="login" onSubmit={(e) => {
      e.preventDefault();
      if (!email.trim() || !password) { setMsg("이메일과 비밀번호를 적어주세요."); return; }
      void run(() => signIn(email, password));
    }}>
      <label>이메일<input type="email" autoComplete="username" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>비밀번호<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <p className="note" role="status">{busy ? "확인하고 있어요." : msg}</p>
      <div className="chips">
        <button disabled={busy}>로그인</button>
        <button type="button" disabled={busy} onClick={() => { if (email.trim()) void run(() => resetPassword(email)); else setMsg("위에 이메일을 먼저 적어주세요."); }}>비밀번호 찾기</button>
        {onClose && <button type="button" onClick={onClose}>닫기</button>}
      </div>
    </form>
  );
}

export function SyncBox() {
  const s = useSync(), [open, setOpen] = useState(false);
  const out = () => ask({
    title: "로그아웃할까요?", note: "이 기기의 기록은 그대로 남고, 다른 기기와는 더 맞추지 않아요.", yes: "로그아웃",
    run: () => { setOpen(false); void signOut().then(() => toast("로그아웃했어요.")); }
  });
  return (
    <section className="set">
      <h2>기기 연동</h2>
      {!s.on ? <>
        <p className="note">로그인하면 읽음, 스크랩, 아는 용어, 숨긴 주제, 분야 순서를 다른 기기와 맞춰요. 뉴스는 로그인하지 않아도 모두 볼 수 있어요.</p>
        {open ? <Login onClose={() => setOpen(false)} /> : <div className="chips"><button onClick={() => setOpen(true)}>로그인</button></div>}
      </> : s.status === "expired" ? <>
        <p className="note">로그인이 풀렸어요. 다시 로그인하면 이어서 맞춰요.</p>
        <Login />
      </> : <>
        <p className="note" role="status">{s.email && <>{s.email}<br /></>}{say(s)}</p>
        <div className="chips">
          <button disabled={s.status === "busy"} onClick={() => syncNow(true)}>지금 맞추기</button>
          <button onClick={out}>로그아웃</button>
        </div>
      </>}
    </section>
  );
}
