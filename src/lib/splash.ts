// 로딩 화면 켜고 끄기. 모양과 글은 index.html에 있어요 (React 밖이라 앱이 뜨는 동안 움직임이 안 끊겨요)

/** load: 불러오는 중 · update: 부제목만 "업데이트 중이에요" · off: 스르륵 닫기 */
export function splash(to: "load" | "update" | "off") {
  const el = document.getElementById("splash"), root = document.getElementById("root");
  if (!el || !root) return;
  const off = to === "off";
  el.classList.toggle("off", off);
  if (!off) document.documentElement.classList.toggle("updating", to === "update"); // 닫히는 동안에는 글을 안 바꿔요
  root.inert = !off; // 가려진 화면이 눌리거나 써지지 않게
}
