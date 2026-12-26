import { describe, expect, it } from "vitest";
import { catsOf, glossary, hidden, inOrder, kid, label, linkTerms, termKeys, topOf } from "./brief";
import type { Item } from "./types";

const item = (title: string, more: Partial<Item> = {}): Item => ({ cat: "AI", title, body: "본문", ...more });
const brief = (items: Item[]) => ({ date: "2026-12-26", headline: "", updatedAt: "", items });

describe("브리핑 계산", () => {
  it("날짜를 요일까지 읽어요", () => {
    expect(label("2026-12-26")).toBe("12월 26일 토요일");
    expect(label("2026-12-26", true)).toBe("2026년 12월 26일 토요일");
  });
  it("기사 번호는 날짜와 제목이 같으면 늘 같아요 (바뀌면 읽음 · 스크랩이 안 맞아요)", () => {
    expect(kid("2026-12-26", { title: "가" })).toBe(kid("2026-12-26", { title: "가" }));
    expect(kid("2026-12-26", { title: "오픈AI, 통제를 벗어났던 실험 모델 EIM-1 시험 재개" })).toMatchInlineSnapshot(`"8q89qv"`);
    expect(kid("2026-12-27", { title: "가" })).not.toBe(kid("2026-12-26", { title: "가" }));
  });
  it("분야는 정한 순서대로, 모르는 분야는 보안 앞에", () => {
    expect(catsOf(brief([item("1", { cat: "보안" }), item("2", { cat: "문화" }), item("3"), item("4", { cat: "용어" })]))).toEqual(["AI", "문화", "보안"]);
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
    expect(out.filter((x) => typeof x !== "string").map((x) => (x as { text: string }).text)).toEqual(["양자내성암호"]);
    expect(linkTerms("XPQCX 다음 PQC", keys)[0]).toBe("XPQCX 다음 ");
  });
});
