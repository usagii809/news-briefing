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
    version: "v1.2.39",
    date: "12/27",
    title: "설명 안의 용어도 누르기",
    items: [
      { tag: "신규", text: "용어 설명 안에 있는 다른 용어도 눌러서 뜻을 볼 수 있어요" },
      { tag: "신규", text: "뜻 창 위의 버튼을 누르면 앞에서 보던 용어로 돌아가요" }
    ]
  },
  { version: "v1.2.38", date: "12/27", title: "배경지식", items: [{ tag: "변경", text: "‘배경부터 보기’를 ‘배경지식’으로 바꿨어요" }] },
  {
    version: "v1.2.37",
    date: "12/27",
    title: "용어 한자 위치",
    items: [
      { tag: "변경", text: "용어를 누르면 괄호 안에 한자가 먼저, 영어가 다음에 보여요" },
      { tag: "수정", text: "뜻 창 제목을 둘러싸던 테두리를 없앴어요" }
    ]
  },
  {
    version: "v1.2.36",
    date: "12/27",
    title: "용어에 한자 표시",
    items: [
      { tag: "신규", text: "용어를 누르면 한자어는 한자도 함께 보여요" }
    ]
  },
  {
    version: "v1.2.35",
    date: "12/27",
    title: "용어 점선 다듬기",
    items: [
      { tag: "수정", text: "기사 점선이 앞말까지 길게 그어지지 않고 용어에만 그어져요" },
    ],
  },
  {
    version: "v1.2.33",
    date: "12/27",
    title: "쉬워진 용어집",
    items: [
      { tag: "신규", text: "뜻을 보고 ‘알아요’를 누르면 아는 용어로 옮겨지고 기사 점선도 사라져요" },
      { tag: "신규", text: "용어집을 분야별로 보고, 그 용어가 나온 뉴스로 바로 갈 수 있어요" },
      { tag: "신규", text: "어려운 소식은 ‘배경부터 보기’를 펼쳐 볼 수 있어요" },
      { tag: "변경", text: "요약과 눈여겨볼 점의 용어도 눌러서 뜻을 볼 수 있어요. 점선은 처음 나올 때 한 번만 보여요" }
    ]
  },
  {
    version: "v1.1.31",
    date: "12/27",
    title: "업데이트 중 표시",
    items: [
      { tag: "신규", text: "새 버전을 받는 동안 \"업데이트 중이에요\"를 보여줘요" },
      { tag: "수정", text: "새 버전을 못 받거나 10초가 지나면 새로고침하지 않고 그대로 쓸 수 있어요" }
    ]
  },
  { version: "v1.1.30", date: "12/26", title: "분야 카드", items: [{ tag: "변경", text: "분야마다 카드로 나눠서 구분하기 쉬워요" }] },
  {
    version: "v1.1.29",
    date: "12/26",
    title: "분야로 바로 가기",
    items: [
      { tag: "변경", text: "분야 버튼을 누르면 목록에서 그 분야로 바로 가요" },
      { tag: "신규", text: "내려 읽으면 분야 버튼도 지금 분야로 바뀌어요" }
    ]
  },
  { version: "v1.1.28", date: "12/26", title: "분야 화살표", items: [{ tag: "신규", text: "분야 버튼 끝의 화살표를 누르면 옆으로 넘어가요" }] },
  { version: "v1.1.27", date: "12/26", title: "분야 버튼", items: [{ tag: "변경", text: "옆에 버튼이 더 있으면 끝이 흐려져서 알 수 있어요" }] },
  { version: "v1.1.26", date: "12/26", title: "여백", items: [{ tag: "변경", text: "기사 목록과 오른쪽 끝 표시 사이를 띄웠어요" }] },
  {
    version: "v1.1.25",
    date: "12/26",
    title: "잡고 움직이기",
    items: [
      { tag: "신규", text: "오른쪽 끝 표시를 잡고 움직이면 그 기사로 바로 가요" },
      { tag: "변경", text: "분야는 가로줄, 기사는 점으로 보여줘요" }
    ]
  },
  { version: "v1.1.24", date: "12/26", title: "읽는 위치", items: [{ tag: "신규", text: "오른쪽 끝의 점으로 지금 어느 분야를 읽는지 보여줘요" }] },
  { version: "v1.1.23", date: "12/26", title: "아래 메뉴", items: [{ tag: "변경", text: "지금 보고 있는 메뉴를 길쭉한 점으로 보여줘요" }] },
  {
    version: "v1.1.22",
    date: "12/26",
    title: "분야별 접기",
    items: [
      { tag: "신규", text: "분야 제목을 누르면 접고 펼칠 수 있어요" },
      { tag: "신규", text: "접어둔 분야는 다음 날에도 접혀 있어요" }
    ]
  },
  {
    version: "v1.1.21",
    date: "12/26",
    title: "기사 화면",
    items: [
      { tag: "변경", text: "기사를 누르면 그 기사만 보이는 화면으로 들어가요" },
      { tag: "신규", text: "기사 아래 ‘다음 뉴스’로 이어서 읽을 수 있어요" },
      { tag: "변경", text: "목록은 제목과 두 줄 요약만 보여줘서 훑어보기 쉬워요" }
    ]
  },
  { version: "v1.0.20", date: "12/26", title: "새 아이콘", items: [{ tag: "변경", text: "앱 아이콘을 종이 신문 느낌의 해돋이로 바꿨어요" }] },
  { version: "v1.0.19", date: "12/26", title: "업데이트 알림", items: [{ tag: "신규", text: "새 버전으로 바뀌면 화면 아래에 알려줘요" }] },
  {
    version: "v1.0.18",
    date: "12/26",
    title: "첫 화면 정리",
    items: [
      { tag: "변경", text: "날짜 밑 요약 문장을 빼서 첫 소식이 더 위에 보여요" },
      { tag: "변경", text: "읽음 수와 업데이트 시각을 한 줄로 합쳤어요" },
      { tag: "수정", text: "출처 줄 끝에 남던 점과 잘려 보이던 분야 버튼을 고쳤어요" }
    ]
  },
  {
    version: "v1.0.17",
    date: "12/26",
    title: "기사 읽기 편하게",
    items: [
      { tag: "변경", text: "펼친 기사의 제목 · 요약 · 본문을 크기와 굵기로 구분했어요" },
      { tag: "변경", text: "눈여겨볼 점을 줄로 나눠 보여줘요" },
      { tag: "변경", text: "글꼴을 Pretendard로 바꿨어요" }
    ]
  },
  { version: "v1.0.16", date: "12/26", title: "버전 번호", items: [{ tag: "변경", text: "처음 만들 때부터 올린 횟수로 버전 번호를 맞췄어요" }] },
  {
    version: "v1.0.15",
    date: "12/26",
    title: "뉴스 브리핑 앱",
    items: [
      { tag: "신규", text: "로그인 없이 누구나 볼 수 있어요" },
      { tag: "신규", text: "홈 화면에 추가하면 앱처럼 열려요" },
      { tag: "변경", text: "읽음 · 스크랩 · 설정은 이 기기에만 남아요" }
    ]
  },
  // 여기부터 아래는 claude.ai 페이지 시절 (v0.1.1 ~ v0.1.14)
  { version: "v0.1.14", date: "12/26", title: "스크랩", items: [{ tag: "변경", text: "'저장'을 '스크랩'으로 바꾸고 경제 · 국제 등 새 분야를 보여줘요" }] },
  { version: "v0.1.13", date: "12/26", title: "목록에 오늘의 용어", items: [{ tag: "변경", text: "따라오는 속도를 조금 올리고 오늘의 용어를 넣었어요" }] },
  { version: "v0.1.12", date: "12/26", title: "목록 한 덩어리로", items: [{ tag: "변경", text: "목록을 하나로 합치고 한 템포 느리게 따라와요" }] },
  { version: "v0.1.11", date: "12/26", title: "목록 접고 펼치기", items: [{ tag: "변경", text: "분야를 누르면 기사 목록이 접히고 펼쳐져요" }] },
  { version: "v0.1.10", date: "12/26", title: "분야별 기사 목록", items: [{ tag: "신규", text: "넓은 화면 오른쪽에서 분야별 기사 목록이 따라와요" }] },
  { version: "v0.1.9", date: "12/26", title: "읽기 편하게", items: [{ tag: "변경", text: "분야 · 매체 · 날짜 사이에 점을 넣고 본문에 문단을 나눴어요" }] },
  { version: "v0.1.8", date: "12/26", title: "이름을 뉴스 브리핑으로", items: [{ tag: "변경", text: "'눈여겨볼 점' · '확인되지 않은 점' · '일부 확인 안 됨'으로 문구를 다듬었어요" }] },
  { version: "v0.1.7", date: "12/26", title: "확인되지 않은 점 작게", items: [{ tag: "변경", text: "작은 회색 글씨로 기사 아래쪽에 보여줘요" }] },
  { version: "v0.1.6", date: "12/26", title: "확인되지 않은 점", items: [{ tag: "신규", text: "무엇이 확인되지 않았는지 기사 안에 보여줘요" }] },
  { version: "v0.1.5", date: "12/26", title: "청록색", items: [{ tag: "변경", text: "색을 빨간색에서 청록색으로 바꿨어요" }] },
  { version: "v0.1.4", date: "12/26", title: "분야 고르기 삭제", items: [{ tag: "변경", text: "받아볼 분야를 고르는 기능을 뺐어요" }] },
  { version: "v0.1.3", date: "12/26", title: "앱처럼 개편", items: [{ tag: "신규", text: "꼭 볼 소식 · 펼쳐 읽기 · 읽음 · 저장 · 숨기기 · 달력 · 용어집 · 설정 · 휴대폰 아래 메뉴" }] },
  { version: "v0.1.2", date: "12/26", title: "용어 분야", items: [{ tag: "신규", text: "그날 나온 전문용어를 따로 모아 봐요" }] },
  { version: "v0.1.1", date: "12/26", title: "첫 페이지", items: [{ tag: "신규", text: "날짜별 보기 · 분야 버튼 · 검색 · 백업" }] }
];
