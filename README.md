# 뉴스 브리핑

매일 아침 올라오는 뉴스 브리핑을 읽는 웹앱이에요. 로그인 없이 누구나 볼 수 있고, 홈 화면에 추가하면 앱처럼 열려요.

- **주소:** https://usagii809.github.io/news-briefing/
- **기술:** TypeScript · React · Vite · PWA · Firebase (로그인한 기기만)
- **뉴스:** `news/날짜.json` 하루에 파일 하나. 예약 작업이 매일 아침 올려요
- **저장:** 읽음 · 스크랩 · 아는 용어 · 설정은 보는 사람의 기기(localStorage)에 남아요. 설정에서 로그인한 기기끼리만 Firestore로 맞춰요 (하루살이와 같은 Firebase 프로젝트)
- **경제 지표:** GitHub Actions가 하루 다섯 번 받아 `market` 가지에 둔 파일을 읽어요. 출처와 일정 적는 법은 [docs/market.md](docs/market.md)
- **날씨:** [Open-Meteo](https://open-meteo.com/)에서 받아요 (키 없음, 비상업용 무료). 설정에서 고른 도시의 좌표만 보내요. 기상특보(기상청)와 대기질(에어코리아)은 GitHub Actions가 한 시간에 두 번 받아 `weather` 가지에 둔 파일을 읽어요 (공공데이터포털 인증키는 시크릿 `DATA_GO_KR_KEY`)

## 처음 한 번만

1. [Node.js](https://nodejs.org) 22 버전을 설치해요.
2. 이 폴더에서 `npm install`을 실행해요.
3. GitHub 레포 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 바꿔요.

## 자주 쓰는 명령

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 내 컴퓨터에서 미리보기 |
| `npm test` | 계산 · 뉴스 파일 자동 테스트 |
| `npm run build` | 배포용 파일 만들기 (`dist/`) |
| `node scripts/check-news.mjs 2026-12-26` | 하루치 뉴스 파일 검사 (설치 없이 돼요) |
| `node scripts/check-news.mjs --terms` | 용어집에 있는 용어 모두 보기 |
| `node scripts/link-terms.mjs 2026-12-26` | 밑줄 그을 용어(`terms`)를 채우고 앞뒤 글 보기. `12:-발의`를 붙이면 12번에서 빼기 |
| `node scripts/link-prev.mjs 2026-12-26` | 이어진 소식 후보 보기. `3:2026-12-24#5`를 붙이면 3번을 그 기사에 잇기, `3:-`는 빼기 |
| `node scripts/add-update.mjs` | 오늘과 지난 7일 기사 보기. `2026-12-26#23`을 붙이면 본문 보기, 그 뒤에 `'문장' '달라진 내용' '출처'`까지 붙이면 달라진 내용 넣기 |
| `node scripts/add-voices.mjs 2027-01-01` | 그날 기사와 누리꾼 의견 보기. 뒤에 `의견.json`을 붙이면 의견 넣기 |
| `node scripts/check-market.mjs` | 지표 일정과 한국 기준금리 표 검사 |
| `sh scripts/publish-market.sh` | 지표 일정과 한국 기준금리 표만 검사해서 `main`에 올리기 |
| `sh scripts/publish-news.sh 2026-12-26` | 하루치 뉴스를 검사해서 `main`에 올리기 |

`main`에 올라가면 GitHub Actions가 테스트 → 빌드 → GitHub Pages 배포까지 자동으로 해요. 뉴스 파일이 잘못되면 배포가 멈추고 전날 화면이 그대로 남아요.

## 버전

설정 맨 아래에 지금 버전이 보여요. 부자 · 하루살이와 같은 규칙이에요.

| 자리 | 뜻 | 바꾸는 법 |
|---|---|---|
| 첫째 | 큰 변화 (앱을 새로 만들 정도) | 직접 올려요 |
| 둘째 | 기능 묶음 (큰 기능이 들어갔을 때) | 직접 올려요 |
| 셋째 | 앱을 올린 횟수 (claude.ai 페이지로 만들던 때의 14번 포함) | 올릴 때마다 1씩. 앞자리를 올려도 0으로 돌아가지 않아요 (v1.0.18 → v1.1.19) |

앱에 보이는 버전 = `package.json`의 `version` = `docs/CHANGELOG.md` 맨 윗줄 번호예요. 매일 올라가는 뉴스는 세지 않아요.

## 폴더 구조

| 위치 | 내용 |
|---|---|
| `news/` | 브리핑 원본. 하루에 파일 하나 |
| `scripts/news.mjs` | 뉴스 파일 검사 · 앱이 받을 묶음(목록 · 하루치 · 한 달치 · 용어) 만들기. 테스트는 `src/lib/news.test.ts` |
| `scripts/figs.mjs` | 기사 속 그림(`figs`)의 모양 검사. 형식은 [docs/figures.md](docs/figures.md) |
| `scripts/maps.mjs` · `map-lib.mjs` · `fig-icons.mjs` | 지도 이름 찾기 · 좌표 계산 · 그림 아이콘 |
| `scripts/make-maps.mjs` · `map-names.mjs` | 바탕 지도 만들기 (행정구역이 바뀔 때만). [docs/maps.md](docs/maps.md) |
| `docs/updates.md` | 나중에 달라진 내용(`updates`)의 형식. 검사는 `scripts/news.mjs` |
| `docs/voices.md` | 누리꾼 의견(`voices`)의 형식. 검사는 `scripts/news.mjs` |
| `scripts/terms.mjs` | 용어 이름 · 본문에서 용어를 찾는 규칙 (앱과 `news.mjs`가 같이 써요) |
| `src/lib/brief.ts` | 날짜 · 기사 번호 · 분야 순서 · 꼭 볼 소식 · 숨긴 주제 · 용어 줄긋기 · 본문 나누기. 테스트 있음 |
| `src/lib/newsData.ts` | 뉴스 받아오기 (목록은 열 때마다, 하루치 · 한 달치는 볼 때만). 끊기거나 저장이 안 될 때의 테스트는 `src/lib/broken.test.ts` |
| `src/lib/store.ts` | 이 기기 기록: 읽음 · 스크랩 · 숨긴 주제 · 분야 순서 · 아는 용어 · 글자 크기 · 날씨 지역. 테스트 있음 |
| `src/lib/sync.ts` · `syncState.ts` · `syncCore.ts` · `src/ui/sync.tsx` | 기기 연동: 로그인 · 주고받기 / 상태와 못 올린 것 / 합치는 규칙(테스트 있음) / 설정의 칸 |
| `src/lib/weather.ts` · `src/ui/Sky.tsx` · `src/ui/Hours.tsx` | 날씨 받아오기 · 읽기 · 아이콘 · 시간별 꺾은선. 테스트 있음 |
| `scripts/weather.mjs` · `.github/workflows/weather.yml` · `src/lib/air.ts` | 특보 · 대기질 받아서 도시별로 추리기 · 예약 · 앱에서 읽기. 테스트는 `src/lib/air.test.ts` |
| `scripts/market.mjs` · `market-list.mjs` · `.github/workflows/market.yml` | 지표 받기 · 지표와 위젯의 목록 · 예약. 테스트는 `src/lib/market.test.ts` |
| `scripts/market-events.json` · `market-bok.json` | 일정 · 한국 기준금리 표. 적는 법은 [docs/market.md](docs/market.md) |
| `src/lib/market.ts` · `src/screens/Market.tsx` · `src/ui/Plot.tsx` | 지표 읽기와 계산 · 화면 · 그래프. 테스트 있음 |
| `src/lib/trail.ts` | 이동 기록 (뒤로 · 앞으로 가기) |
| `src/lib/swipe.ts` | 옆으로 밀어서 화면 넘기기. 테스트 있음 |
| `src/lib/rail.ts` | 오른쪽 끝 표시의 자리 계산. 테스트 있음 |
| `index.html` · `src/lib/splash.ts` | 로딩 화면의 모양 · 켜고 끄기 |
| `src/lib/version.ts` · `changelog.ts` | 새 버전 확인 · 업데이트 · 앱 안 업데이트 내역 (쓰는 사람 말로) |
| `src/screens/` | 브리핑(Today) · 지난 뉴스(Archive) · 스크랩(Saved) · 기사(Article) · 용어집(Terms) · 통합 검색(Search) · 오늘 날씨(WeatherDay) · 경제 지표(Market) · 설정(Settings) |
| `src/maps/*.json` · `src/lib/map.ts` · `src/ui/Map.tsx` | 바탕 지도 · 지도 자리 잡기 · 그리기. 계산은 테스트 있음 |
| `src/lib/fig.ts` · `src/ui/Figure.tsx` | 기사 속 그림의 계산 · 그리기. 계산은 테스트 있음 |
| `src/ui/` | 목록의 기사 한 줄 · 변경 사항 칸 · 용어 · 옆 목록 · 오른쪽 점 · 맨 위로 버튼 · 돋보기 · 창과 알림 |
| `docs/CHANGELOG.md` · `docs/decisions.md` | 버전별 내역 · 정한 규칙과 이유 |
| `.github/check-layout.mjs` | 배포 전 파일 위치 확인 |
| `docs/icon.svg` · `scripts/make-icons.sh` | 앱 아이콘 원본 · PNG 만들기 |
