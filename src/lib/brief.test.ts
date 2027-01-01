import { describe, expect, it } from "vitest";
import { MOVABLE, ORDER, catsOf, clock, countIn, fieldsOf, fullTitle, glossary, has, headsOf, hidden, inOrder, kid, label, linkTerms, moved, newsText, orderOf, partsOf, sortTerms, termKeys, termText, topOf, trailTo, wordsOf, voiceDay } from "./brief";
import type { Item } from "./types";

const item = (title: string, more: Partial<Item> = {}): Item => ({ cat: "AI", title, body: "본문", ...more });
const brief = (items: Item[]) => ({ date: "2026-12-26", headline: "", updatedAt: "", items });

describe("브리핑 계산", () => {
  it("날짜를 요일까지 읽어요", () => {
    expect(label("2026-12-26")).toBe("12월 26일 토요일");
    expect(label("2026-12-26", true)).toBe("2026년 12월 26일 토요일");
  });
  it("요약한 시각을 기기 시간으로, 틀린 값이면 빈 글", () => {
    expect(clock(new Date(2027, 0, 1, 8, 8).toISOString())).toBe("1월 1일 08:08");
    expect(clock()).toBe("");
    expect(clock("모름")).toBe("");
  });
  it("기사 번호는 날짜와 제목이 같으면 늘 같아요 (바뀌면 읽음 · 스크랩이 안 맞아요)", () => {
    expect(kid("2026-12-26", { title: "가" })).toBe(kid("2026-12-26", { title: "가" }));
    expect(kid("2026-12-26", { title: "오픈AI, 통제를 벗어났던 실험 모델 EIM-1 시험 재개" })).toMatchInlineSnapshot(`"8q89qv"`);
    expect(kid("2026-12-27", { title: "가" })).not.toBe(kid("2026-12-26", { title: "가" }));
  });
  it("눌렀을 때 용어 이름은 괄호 안에 한자가 먼저", () => {
    expect(fullTitle(item("금리(Interest Rate)", { hanja: "金利" }))).toBe("금리(金利, Interest Rate)");
    expect(fullTitle(item("기소", { hanja: "起訴" }))).toBe("기소(起訴)");
    expect(fullTitle(item("서버(Server)"))).toBe("서버(Server)");
  });
  it("분야는 정한 순서대로, 모르는 분야는 보안 앞에", () => {
    expect(catsOf(brief([item("1", { cat: "보안" }), item("2", { cat: "문화" }), item("3"), item("4", { cat: "용어" })]))).toEqual(["AI", "문화", "보안"]);
  });
  it("설정에서 옮긴 분야 순서를 따라요", () => {
    const b = brief([item("1"), item("2", { cat: "보안" }), item("3", { cat: "경제" }), item("4", { cat: "문화" })]);
    expect(catsOf(b, moved(MOVABLE, MOVABLE.indexOf("보안"), 0))).toEqual(["보안", "AI", "경제", "문화"]);
    expect(moved(["가", "나", "다"], 0, 2)).toEqual(["나", "다", "가"]);
  });
  it("안 옮겼으면 처음 순서, 저장된 순서에 없는 분야도 안 빠져요", () => {
    expect(orderOf([])).toEqual(ORDER);
    expect(orderOf(["없는 분야"])).toEqual(ORDER);
    expect(orderOf(["보안", "AI", "보안"])).toEqual(["보안", "AI", "클로드", "경제", "부동산", "철도", "정치·사회", "국제", "과학·기술", "생활·건강", "일반"]);
  });
  it("클로드는 AI 바로 다음, 이미 순서를 옮긴 기기에서도", () => {
    expect(ORDER.slice(0, 3)).toEqual(["AI", "클로드", "경제"]);
    expect(orderOf(["경제", "AI", ...MOVABLE.filter((c) => !["경제", "AI", "클로드"].includes(c))]).slice(0, 4)).toEqual(["경제", "AI", "클로드", "부동산"]);
  });
  it("꼭 볼 소식은 번호 순서, 없으면 분야마다 하나", () => {
    const a = item("a", { top: 2 }), b = item("b", { top: 1 }), c = item("c"), d = item("d", { cat: "경제" });
    expect(topOf([a, b, c], ["AI"])).toEqual([b, a]);
    expect(topOf([c, item("e"), d], ["AI", "경제"])).toEqual([c, d]);
  });
  it("다음 뉴스 순서는 꼭 볼 소식 다음에 분야별로, 겹치지 않게", () => {
    const a = item("a", { cat: "경제" }), b = item("b", { cat: "경제", top: 1 }), c = item("c");
    expect(inOrder([a, b, c], ["AI", "경제"])).toEqual([b, c, a]);
  });
  it("숨긴 단어는 제목 · 주제에서 대소문자 없이 찾아요", () => {
    expect(hidden(item("OpenAI 소식"), ["openai"])).toBe(true);
    expect(hidden(item("소식", { tags: ["비트코인"] }), ["비트"])).toBe(true);
    expect(hidden(item("소식", { body: "비트코인" }), ["비트코인"])).toBe(false);
  });
});

describe("검색", () => {
  it("낱말이 모두 들어 있으면 순서와 띄어쓰기가 달라도 찾아요", () => {
    const text = newsText(item("OpenAI, 새 모델 공개", { body: "반도체 가격이 올랐어요." }));
    expect(has(text, wordsOf("openai 반도체"))).toBe(true);
    expect(has(text, wordsOf(" 반도체   가격 "))).toBe(true);
    expect(has(text, wordsOf("반도체 부동산"))).toBe(false);
  });
  it("아직 치는 중인 자음 · 모음은 빼고 찾아요", () => {
    expect(wordsOf("금ㄹ")).toEqual(["금"]);
    expect(wordsOf("기준 ㄱ")).toEqual(["기준"]);
    expect(wordsOf("  ")).toEqual([]);
  });
  it("용어는 한자 · 읽는 법 · 다른 표기로도 찾아요", () => {
    const t = termText(item("금리(Interest Rate)", { hanja: "金利", say: "인터레스트 레이트", aka: ["이자율"] }));
    for (const w of ["金利", "인터레스트", "이자율", "interest"]) expect(has(t, [w])).toBe(true);
  });
});

describe("용어", () => {
  const t = (title: string, date = "2026-12-26") => ({ ...item(title, { cat: "용어" }), date });
  it("같은 이름은 최신 것 하나만", () => {
    expect(glossary([t("양자내성암호(PQC)", "2026-12-27"), t("양자내성암호(PQC, 옛)", "2026-12-26")]).map((x) => x.date)).toEqual(["2026-12-27"]);
  });
  it("본문에서 처음 나온 용어에만 줄을 긋고, 글자는 하나도 안 바뀌어요", () => {
    const keys = termKeys(glossary([t("양자내성암호(PQC, Post-Quantum Cryptography)"), t("암호(ENC)")]));
    const body = "XPQCX와 PQC는 달라요. 양자내성암호는 PQC예요.";
    const out = linkTerms(body, keys);
    expect(out.map((x) => (typeof x === "string" ? x : x.text)).join("")).toBe(body);
    expect(out.filter((x) => typeof x !== "string").map((x) => (x as { text: string }).text)).toEqual(["PQC"]);
    expect(linkTerms("XPQCX 다음 PQC", keys)[0]).toBe("XPQCX 다음 ");
  });
  const cut = (s: string, titles: string[], used?: Set<string>, known?: string[]) =>
    linkTerms(s, termKeys(glossary(titles.map((x) => t(x)))), used, known).flatMap((x) => (typeof x === "string" ? [] : [x.text]));
  it("낱말로 쓰인 자리에만 그어요", () => {
    expect(cut("로그인 뒤 디스패치", ["로그(Log)", "패치(Patch)"])).toEqual([]);
    expect(cut("로그를 보고 패치하세요", ["로그(Log)", "패치(Patch)"])).toEqual(["로그", "패치"]);
    expect(cut("CVE-2026-1과 20MW, 8기가와트급", ["CVE(Common)", "메가와트(MWH)", "기가와트(GW)"])).toEqual(["CVE", "기가와트"]);
  });
  it("요약에서 그은 용어는 본문에서 다시 안 긋고, 아는 용어는 아예 안 그어요", () => {
    const used = new Set<string>();
    expect(cut("패치 소식", ["패치(Patch)", "취약점(V)"], used)).toEqual(["패치"]);
    expect(cut("취약점 패치", ["패치(Patch)", "취약점(V)"], used)).toEqual(["취약점"]);
    expect(cut("취약점 패치", ["패치(Patch)", "취약점(V)"], undefined, ["패치"])).toEqual(["취약점"]);
  });
  it("적어둔 용어(terms)가 있으면 그것만 그어요: \"한 발의 값\"은 발의가 아니에요", () => {
    const keys = termKeys(glossary([t("발의"), t("방공"), t("인젝션(Injection)")]));
    const cutOnly = (s: string, only?: string[]) => linkTerms(s, keys, undefined, undefined, only).flatMap((x) => (typeof x === "string" ? [] : [x.text]));
    expect(cutOnly("방공 무기 한 발의 값", ["방공"])).toEqual(["방공"]);
    expect(cutOnly("방공 법안을 발의했어요", ["방공", "발의"])).toEqual(["방공", "발의"]);
    expect(cutOnly("인젝션", ["주입 취약점"])).toEqual(["인젝션"]);
    expect(cutOnly("방공", [])).toEqual([]);
    expect(cutOnly("방공")).toEqual(["방공"]);
  });
  it("아는 긴 용어 안의 짧은 용어도 안 그어요", () => {
    expect(cut("현물 ETF와 ETF", ["현물 ETF(Spot)", "ETF(Fund)"], undefined, ["현물 ETF"])).toEqual(["ETF"]);
  });
  it("이름 앞에 꾸미는 말이 붙은 표기는 이름에만 그어요", () => {
    const keys = termKeys(glossary([{ ...t("스트래티지(Strategy)"), aka: ["상장사 스트래티지", "마이크로스트래티지"] }]));
    expect(keys.map((k) => k[0])).toEqual(["마이크로스트래티지", "스트래티지"]);
    expect(linkTerms("상장사 스트래티지는", keys).map((x) => (typeof x === "string" ? x : `[${x.text}]`)).join("")).toBe("상장사 [스트래티지]는");
  });
  it("뜻 창에서 다른 용어로 가면 길이 늘고, 지나온 용어를 다시 누르면 그 자리로 돌아가요", () => {
    const [a, b, c] = glossary([t("가"), t("나"), t("다")]);
    expect(trailTo(trailTo([], a), b)).toEqual([a, b]);
    expect(trailTo([a, b, c], a)).toEqual([a]);
  });
  it("용어집 분야는 브리핑 순서대로, 비트코인은 경제 다음, 새 분야도 저절로", () => {
    const f = (...fields: string[]) => ({ ...t(fields.join()), fields });
    expect(fieldsOf(glossary([f("보안", "비트코인"), f("문화"), f("경제"), f("AI")]))).toEqual(["AI", "경제", "비트코인", "문화", "보안"]);
    expect(fieldsOf(glossary([f("보안", "비트코인"), f("경제"), f("AI")]), ["경제", "보안", "AI"])).toEqual(["경제", "비트코인", "보안", "AI"]);
  });
});

describe("본문 나누기", () => {
  const body = "가. 나.\n\n다. 라.\n\n마.", up = (at: string) => ({ at, date: "2026-12-27", text: `${at} 새로`, source: "자료" });
  const fig = (after: number) => ({ type: "bars" as const, title: `그림${after}`, source: "자료", after, rows: [] });
  const view = (more: Partial<Item>) => partsOf(item("제목", { body, ...more })).map((p) => [p.text.join("*"), p.notes.map((u) => u.at).join(), p.figs.map((f) => f.title).join()]);
  it("넣을 것이 없으면 한 덩어리예요", () => { expect(view({})).toEqual([[body, "", ""]]); });
  it("그 문장 끝에 표시하고, 그 문단 바로 밑에서 나눠요", () => {
    expect(view({ updates: [up("다.")] })).toEqual([["가. 나.\n\n다.* 라.", "다.", ""], ["마.", "", ""]]);
    expect(view({ updates: [up("마.")] })).toEqual([["가. 나.\n\n다. 라.\n\n마.*", "마.", ""]]);
  });
  it("한 문단에 둘이면 글 순서대로, 그림과 같은 문단이어도 돼요", () => {
    expect(view({ updates: [up("라."), up("다.")], figs: [fig(2), fig(9)] })).toEqual([["가. 나.\n\n다.* 라.*", "다.,라.", "그림2"], ["마.", "", "그림9"]]);
  });
  it("본문에 없는 문장이면 건너뛰어요", () => { expect(view({ updates: [up("없음.")] })).toEqual([[body, "", ""]]); });
});

describe("본문 소제목", () => {
  it("문단 첫 줄이 짧고 마침표가 없으면 소제목이에요", () => {
    expect(headsOf("앞글.\n\n새 소식\n가. 나.\n\n다.\n\n지금은 어느 쪽?\n라.")).toEqual([{ text: "앞글." }, { head: "새 소식", text: "가. 나.\n\n다." }, { head: "지금은 어느 쪽?", text: "라." }]);
    expect(headsOf("새 소식\n가.")).toEqual([{ head: "새 소식", text: "가." }]);
  });
  it("보통 문단이나 * 뒤에 이어지는 글은 그대로예요", () => {
    for (const s of ["가. 나.\n\n다.", "짧은 문장이에요.\n가.", "마지막 줄", "스무 자를 훌쩍 넘어가는 아주 긴 첫 줄은 소제목이 아니에요\n가."]) expect(headsOf(s)).toEqual([{ text: s }]);
    expect(headsOf(" 이어지는 글\n가.", false)).toEqual([{ text: " 이어지는 글\n가." }]);
  });
});

describe("용어집 정렬", () => {
  const t = (title: string, n: number, on: Record<string, number>, more = {}) => ({ ...item(title, { cat: "용어" }), date: "2026-12-27", name: title, n, on, ...more });
  const list = [
    t("가", 0, {}, { since: "2026-12-27", rise: 0 }),
    t("나", 9, { "2026-12-01": 2, "2026-11-27": 1 }, { since: "2026-12-01", rise: -0.1, seen: [{ date: "2026-12-01", title: "a" }] }),
    t("다", 4, { "2026-12-27": 4 }, { since: "2026-12-20", rise: 0.2, seen: [{ date: "2026-12-27", title: "b" }] })
  ];
  const names = (sort: Parameters<typeof sortTerms>[1], span = 0) => sortTerms(list, sort, (x) => countIn(x, span, "2026-12-27")).map((x) => x.name).join("");
  it("기간 안의 기사만 세요", () => {
    expect([0, 100, 30, 7].map((s) => countIn(list[1], s, "2026-12-27"))).toEqual([9, 3, 2, 0]);
  });
  it("여섯 가지 순서", () => {
    expect(names("many")).toBe("나다가");
    expect(names("many", 30)).toBe("다나가");
    expect(names("few")).toBe("다나가"); // 한 번도 안 나온 건 뒤로
    expect(names("recent")).toBe("다나가");
    expect(names("new")).toBe("가다나");
    expect(names("rise")).toBe("다가나");
    expect(names("abc")).toBe("가나다");
  });
});

describe("누리꾼 의견 날짜", () => {
  it("일주일 넘게 앞선 의견은 며칠 전 것인지도 적어요", () => {
    expect(voiceDay("2027-01-01", "2026-12-31")).toBe("12월 31일");
    expect(voiceDay("2027-01-01", "2026-12-26")).toBe("12월 26일");
    expect(voiceDay("2027-01-01", "2026-12-14")).toBe("12월 14일 (기사 18일 전)");
    expect(voiceDay("2027-01-01", "2027-01-02")).toBe("1월 2일");
  });
});
