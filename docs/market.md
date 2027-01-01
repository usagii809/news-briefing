# 경제 지표와 일정

화면은 `src/screens/Market.tsx`, 계산은 `src/lib/market.ts`, 목록(이름 · 설명 · 출처)은 `scripts/market-list.mjs`예요.

## 값이 오는 길

`.github/workflows/market.yml`이 하루 다섯 번 `scripts/market.mjs`를 돌려서 `market` 가지의 `now.json`을 덮어써요. 앱은 그 파일만 읽어요. 어떻게 받아졌는지는 같은 가지의 `log.txt`에 남아요.
지표마다 따로 받아서, 하나가 실패하면 그 지표만 지난 값을 그대로 둬요.

| 지표 | 출처 | 키 | 늦기 |
|---|---|---|---|
| 코스피 · 코스닥 (2020년부터) | 공공데이터포털 [금융위원회_지수시세정보](https://www.data.go.kr/data/15094807/openapi.do) (공공누리 1유형) | `DATA_GO_KR_KEY` + 활용신청 | 다음 영업일 오후 |
| 국내 금 | 공공데이터포털 [금융위원회_일반상품시세정보](https://www.data.go.kr/data/15094805/openapi.do) (공공누리 1유형) | `DATA_GO_KR_KEY` + 활용신청 | 다음 영업일 오후 |
| 원/달러 · 원/100엔 | [유럽중앙은행](https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html) 기준환율 세 개로 계산 (출처를 적으면 무료) | 없음 | 그날 밤 |
| 한국 기준금리 | `scripts/market-bok.json`에 적어 둔 표. ECOS 키가 있으면 ECOS | 없음 | 표는 사람이나 예약 작업이 고칠 때 |
| 국고채 3년 · 한국 물가 · 한국 실업률 | [한국은행 ECOS](https://ecos.bok.or.kr/) | `ECOS_KEY` | 당일 · 다음 달 |
| 미국 기준금리 | 뉴욕 연방준비은행 | 없음 | 다음 영업일 |
| 미국 국채 10년 · 2년 | 미국 재무부 | 없음 | 다음 날 아침 |
| WTI유 · 브렌트유 | 미국 에너지정보청(EIA) 현물 가격 | 없음 | 며칠 |
| 미국 물가 · 실업률 | 미국 노동통계국(BLS) | 없음 | 다음 달 |
| 비트코인 | [Coin Metrics](https://github.com/coinmetrics/data) (CC BY-NC 4.0, 비상업용) | 없음 | 다음 날 |

유가는 선물이 아니라 현물 가격이라 뉴스의 유가와 몇 달러 다를 수 있어요. EIA 자료는 출처를 적으면 쓸 수 있고, 이 가격은 EIA가 시장 자료 회사에서 받은 것이에요.

키가 없거나 활용신청을 안 한 지표는 화면에 안 나와요. 준비되면 다음번에 저절로 나타나요. 코스피를 직접 받게 되면 코스피 위젯은 빠져요.

## 위젯으로 보여주는 것

S&P 500 · 나스닥 · VIX · 달러인덱스 · 국제 금은 값을 공개 파일에 옮겨 적게 허락하는 무료 출처를 찾지 못해서, 누구나 붙여 쓸 수 있는 TradingView 위젯으로 보여줘요. 원래 지수 이름(`SP:SPX` · `NASDAQ:IXIC` · `CBOE:VIX` · `KRX:KOSPI`)은 위젯에서 막혀 있어서 대신하는 이름을 써요. 위젯의 TradingView 표시는 가리지 않아요.

## 일정: `scripts/market-events.json`

```json
{ "date": "2027-01-28", "time": "04:00", "name": "미국 기준금리 결정 (FOMC)", "kind": "rate", "sure": true, "note": "한 줄 설명", "src": "https://..." }
```

- `date` · `time`은 **한국 시각**. 미국 장이 끝난 뒤 나오는 실적은 한국에서 다음 날이에요. 시각을 모르면 `time`을 빼요
- `kind`: `rate` 금리 · `stat` 물가 · 고용 · GDP · `earn` 실적
- `sure`: 발표하는 곳이 정한 날짜면 `true`, 예상이면 `false` (화면에 "예상"). 패턴으로 짐작한 날짜를 `true`로 적지 않아요
- `src`: 날짜를 확인한 주소. 꼭 적어요 (앱에는 안 보내요)
- `checked`: 마지막으로 확인한 날
- 2027년 10월 26~27일 FOMC는 금리를 정하지 않고 전략만 논의하는 회의라 일부러 뺐어요 ([연준 발표](https://www.federalreserve.gov/newsevents/pressreleases/monetary20261112a.htm))

`scripts/market-bok.json`은 금리가 바뀐 날과 값(`changes`), 마지막으로 확인한 날(`checked`). 한국은행 [기준금리 추이](https://www.bok.or.kr/portal/singl/baseRate/list?menuNo=200043) 표의 2018년 4월 20일 2.0%는 잘못 적힌 것이라 뺐어요 (ECOS의 날짜별 값은 그때 1.5%).

고친 뒤에는 `node scripts/check-market.mjs`로 확인하고 `sh scripts/publish-market.sh`. 두 파일만 검사해서 올려요.
