// 업데이트 내역 (앱의 설정 → 업데이트 내역에 보여요)
// 앱을 고쳐 올릴 때: package.json version을 올리고, 화면이 바뀌면 여기 맨 위에 같은 번호로 한 묶음을 더해요
export type NoteTag = "신규" | "변경" | "수정";

export interface Release {
  version: string;
  date: string;
  title: string;
  items: { tag: NoteTag; text: string }[];
}

export const CHANGELOG: Release[] = [
  {
    version: "v1.0.1",
    date: "12/26",
    title: "뉴스 브리핑 앱",
    items: [
      { tag: "신규", text: "로그인 없이 누구나 볼 수 있어요" },
      { tag: "신규", text: "홈 화면에 추가하면 앱처럼 열려요" },
      { tag: "변경", text: "읽음 · 스크랩 · 설정은 이 기기에만 남아요" }
    ]
  }
];
