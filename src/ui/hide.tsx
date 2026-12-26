import { useState } from "react";
import type { Item } from "../lib/types";
import { hideWord } from "../lib/store";
import { closeSheet, openSheet, toast } from "./overlay";

function hide(word: string) {
  const w = word.trim();
  if (!w) return;
  hideWord(w);
  closeSheet();
  toast(`‘${w}’ 소식을 숨겼어요. 설정에서 되돌릴 수 있어요.`);
}

/** 숨길 단어 직접 적기 */
export function HideForm() {
  const [w, setW] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); hide(w); setW(""); }}>
      <input value={w} onChange={(e) => setW(e.target.value)} placeholder="숨길 단어" maxLength={30} aria-label="숨길 단어" />
      <button>숨기기</button>
    </form>
  );
}

export const askHide = (i: Item) => openSheet("어떤 주제를 숨길까요?", (
  <>
    <p className="note">고른 단어가 제목이나 주제에 들어간 소식을 모든 날짜에서 숨겨요.</p>
    <div className="chips">{(i.tags || []).map((w) => <button key={w} onClick={() => hide(w)}>{w}</button>)}</div>
    <div className="set"><HideForm /></div>
  </>
));
