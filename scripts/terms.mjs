// 용어 찾기: 이름 · 본문에서 찾을 말 · 찾는 규칙. 앱(src/lib/brief.ts)과 묶음 만들기(scripts/news.mjs)가 같이 써요
/** 용어 이름 = 괄호 앞. 아는 용어도 이 이름으로 적어서, 이름을 바꾸면 아래 RENAMED에도 적어요 */
export const termName = (title) => title.split("(")[0].trim();

/** 바꾼 용어 이름 { 옛 이름: 새 이름 }. 기기에 저장된 아는 용어를 새 이름으로 이어줘요 (src/lib/store.ts) */
export const RENAMED = {
  "주입 취약점": "인젝션", "매개변수": "파라미터", "공격 코드": "익스플로잇", "서버 측 요청 위조": "SSRF",
  "가상자산 채굴기": "코인 마이너", "비밀 키": "시크릿", "접근 키": "액세스 키", "IT 서비스 관리": "ITSM",
  "위임 관리자 권한": "GDAP", "공매도 청산": "숏 청산", "가상사설망": "VPN", "환각": "할루시네이션", "아첨 성향": "아첨"
};
/** 옛 이름이면 새 이름으로 */
export const nowName = (name) => (Object.hasOwn(RENAMED, name) ? RENAMED[name] : name);

/**
 * 본문에서 찾을 말: 이름 · 다른 표기(aka) · 괄호 안 영문 약어(대문자 세 글자부터).
 * 이름 앞에 꾸미는 말만 붙은 표기("상장사 스트래티지")는 빼요. 이름만으로 찾으니까 점선이 이름에만 그어져요
 */
export function termWords(t) {
  const abbr = (t.title.match(/\(([^,)]+)/) || [])[1]?.trim(), name = termName(t.title);
  const aka = (t.aka || []).filter((w) => name.length < 2 || !w.endsWith(` ${name}`));
  return [...new Set([...(name.length > 1 ? [name] : []), ...aka, ...(abbr && /^[A-Z]{3,}$/.test(abbr) ? [abbr] : [])])];
}

const korean = /[가-힣]/, letter = /[A-Za-z가-힣]/, latin = /[A-Za-z0-9]/;
/** 우리말 용어 바로 뒤에 붙어도 되는 글자: 조사 · 하다/되다 · "사, 별, 용" 같은 꼬리 */
const TAIL = /[은는이가을를의에와과도로으만나라부까보처마들및뿐예였입여하되돼한할했된될됐해사별용형급당일]/;
/** 낱말로 쓰인 자리만 찾아요 ("디스패치"의 "패치", "로그인"의 "로그"는 아니에요). 없으면 -1 */
export function findWord(s, w, from = 0) {
  const first = w[0], last = w[w.length - 1];
  for (let k = s.indexOf(w, from); k >= 0; k = s.indexOf(w, k + 1)) {
    const before = s[k - 1] || "", after = s[k + w.length] || "";
    if ((latin.test(first) ? /[A-Za-z]/ : letter).test(before)) continue; // 숫자 뒤는 괜찮아요 ("20MW" · "8기가와트")
    if (latin.test(last) && latin.test(after)) continue;
    if (korean.test(last) && korean.test(after) && !TAIL.test(after)) continue;
    return k;
  }
  return -1;
}
