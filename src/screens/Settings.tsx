import { useState } from "react";
import { downloadBackup } from "../lib/backup";
import { CHANGELOG } from "../lib/changelog";
import { setCity, setSize, showWord, useMine } from "../lib/store";
import { useSync } from "../lib/syncState";
import { APP_VERSION } from "../lib/version";
import { CITIES } from "../lib/weather";
import { HideForm } from "../ui/hide";
import { OrderList } from "../ui/order";
import { openSheet, toast } from "../ui/overlay";
import { SyncBox } from "../ui/sync";

const SIZES: [string, number][] = [["작게", 15], ["보통", 16], ["크게", 19]];

const showChanges = () => openSheet("업데이트 내역", CHANGELOG.map((r) => (
  <div key={r.version} className="rel"><b>{r.version}</b> {r.title} <span className="note">{r.date}</span>
    <ul>{r.items.map((i) => <li key={i.text}>{i.text}</li>)}</ul></div>
)));

export function Settings({ newer, onUpdate, onSaved }: { newer: string | null; onUpdate: () => void; onSaved: () => void }) {
  const mine = useMine(), { on } = useSync(), [busy, setBusy] = useState(false);
  const backup = async () => {
    setBusy(true);
    toast("백업을 준비하고 있어요.");
    const n = await downloadBackup().catch(() => null);
    toast(n === null ? "전체를 불러오지 못해 백업을 멈췄어요. 잠시 후 다시 눌러주세요." : `${n}일치 뉴스를 백업했어요.`);
    setBusy(false);
  };
  return (
    <div className="first">
      <h2>설정</h2>
      <SyncBox />
      <OrderList />
      <section className="set">
        <h2>숨긴 주제</h2>
        <p className="note">{on ? "로그인한 기기에서 모두 숨겨요." : "이 기기에서만 숨겨요."} 원래 브리핑에는 그대로 남아 있어 언제든 되돌릴 수 있어요.</p>
        {mine.hide.length > 0 && <div className="chips">{mine.hide.map((w) => <button key={w} onClick={() => showWord(w)}>{w} 다시 보기</button>)}</div>}
        <HideForm />
      </section>
      <section className="set">
        <h2>본문 글자 크기</h2>
        <div className="chips">{SIZES.map(([n, s]) => <button key={n} aria-pressed={s === mine.size} onClick={() => setSize(s)}>{n}</button>)}</div>
      </section>
      <section className="set">
        <h2>날씨 지역</h2>
        <div className="chips">{CITIES.map(([n]) => <button key={n} aria-pressed={n === mine.city} onClick={() => setCity(n)}>{n}</button>)}</div>
      </section>
      <section className="set">
        <h2>스크랩</h2>
        <div className="chips"><button onClick={onSaved}>스크랩한 소식 {Object.keys(mine.saved).length}건 보기</button></div>
      </section>
      <section className="set">
        <h2>백업</h2>
        <p className="note">모든 브리핑과 스크랩한 소식을 파일 하나로 내려받아요.{!on && " 읽음과 스크랩은 이 기기에만 있어요."}</p>
        <button style={{ marginTop: 12 }} disabled={busy} onClick={() => void backup()}>전체 백업 내려받기</button>
      </section>
      <section className="set">
        <h2>앱 버전</h2>
        <p className="note">{APP_VERSION}{newer && ` (새 버전 ${newer})`}</p>
        <div className="chips">
          <button onClick={showChanges}>업데이트 내역</button>
          {newer && <button onClick={onUpdate}>지금 업데이트</button>}
        </div>
      </section>
    </div>
  );
}
