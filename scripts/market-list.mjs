// 경제 지표의 목록: 이름 · 묶음 · 단위 · 설명 · 출처. 앱(src/lib/market.ts)과 받기(scripts/market.mjs)가 같이 써요
// 새 지표는 여기에 한 줄을 더하고 market.mjs의 GET에 받는 법을 적어요
// kind: day 거래일마다 · step 바뀔 때만 적는 정책금리 · month 한 달에 한 번

export const GROUPS = ["주식", "환율", "금리", "원자재 · 비트코인", "물가 · 고용"];

const KRX = { name: "금융위원회 · 한국거래소", url: "https://www.data.go.kr/data/15094807/openapi.do" };
const ECB = { name: "유럽중앙은행(ECB) 기준환율로 계산", url: "https://data.ecb.europa.eu/methodology/exchange-rates" };
const UST = { name: "미국 재무부", url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve" };
const EIA = { name: "미국 에너지정보청(EIA)", url: "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm" };
const BLS = { name: "미국 노동통계국(BLS)", url: "https://www.bls.gov/" };
const BOK = { name: "한국은행", url: "https://www.bok.or.kr/portal/singl/baseRate/list?menuNo=200043" };
const ECOS = { name: "한국은행 경제통계시스템(ECOS)", url: "https://ecos.bok.or.kr/" };

export const SERIES = [
  { id: "kospi", group: "주식", name: "코스피", unit: "", digits: 2, kind: "day", src: KRX, note: "한국거래소 유가증권시장에 상장된 기업 전체의 주가지수예요." },
  { id: "kosdaq", group: "주식", name: "코스닥", unit: "", digits: 2, kind: "day", src: KRX, note: "기술 · 중소기업이 많은 코스닥시장 전체의 주가지수예요." },
  { id: "usdkrw", group: "환율", name: "원/달러", unit: "원", digits: 1, kind: "day", src: ECB, note: "1달러를 사는 데 드는 원화예요. 오르면 원화 가치가 내려간 거예요." },
  { id: "jpykrw", group: "환율", name: "원/100엔", unit: "원", digits: 1, kind: "day", src: ECB, note: "100엔을 사는 데 드는 원화예요." },
  { id: "bok", group: "금리", name: "한국 기준금리", unit: "%", digits: 2, kind: "step", src: BOK, note: "한국은행 금융통화위원회가 정하는 금리예요. 예금 · 대출 금리의 바탕이 돼요." },
  { id: "fed", group: "금리", name: "미국 기준금리", unit: "%", digits: 2, kind: "step", src: { name: "뉴욕 연방준비은행", url: "https://www.newyorkfed.org/markets/reference-rates/effr" }, note: "연방준비제도(연준)가 정하는 목표 범위의 위쪽 값이에요. 아래쪽은 0.25%포인트 낮아요." },
  { id: "us10y", group: "금리", name: "미국 국채 10년", unit: "%", digits: 2, kind: "day", src: UST, note: "세계 장기 금리의 기준이에요. 오르면 대출 금리는 오르고 주식에는 부담이 되기 쉬워요." },
  { id: "us2y", group: "금리", name: "미국 국채 2년", unit: "%", digits: 2, kind: "day", src: UST, note: "앞으로의 기준금리 예상을 많이 반영해요. 10년물보다 높아지면(장단기 금리 역전) 경기 둔화 신호로 봐요." },
  { id: "kr3y", group: "금리", name: "한국 국고채 3년", unit: "%", digits: 2, kind: "day", src: ECOS, note: "우리나라 시장 금리의 기준이에요." },
  { id: "gold", group: "원자재 · 비트코인", name: "국내 금 (1g)", unit: "원", digits: 0, kind: "day", src: { name: "금융위원회 · 한국거래소", url: "https://www.data.go.kr/data/15094805/openapi.do" }, note: "한국거래소 금시장의 순도 99.99% 1kg 종목 1g 가격이에요." },
  { id: "wti", group: "원자재 · 비트코인", name: "WTI유", unit: "달러", digits: 2, kind: "day", src: EIA, note: "미국 서부 텍사스산 원유 1배럴(약 159리터)의 현물 가격이에요. 뉴스에 나오는 선물 가격과 조금 다르고, 며칠 늦게 나와요." },
  { id: "brent", group: "원자재 · 비트코인", name: "브렌트유", unit: "달러", digits: 2, kind: "day", src: EIA, note: "유럽 북해산 원유 1배럴의 현물 가격이에요. 뉴스에 나오는 선물 가격과 조금 다르고, 며칠 늦게 나와요." },
  { id: "btc", group: "원자재 · 비트코인", name: "비트코인", unit: "달러", digits: 0, kind: "day", src: { name: "Coin Metrics (CC BY-NC 4.0)", url: "https://github.com/coinmetrics/data" }, note: "세계 표준시 기준으로 하루가 끝났을 때의 가격이에요." },
  { id: "krcpi", group: "물가 · 고용", name: "한국 물가 상승률", unit: "%", digits: 1, kind: "month", src: ECOS, note: "소비자물가지수(CPI)가 1년 전 같은 달보다 얼마나 올랐는지예요. 한국은행의 목표는 2%예요." },
  { id: "uscpi", group: "물가 · 고용", name: "미국 물가 상승률", unit: "%", digits: 1, kind: "month", src: BLS, note: "소비자물가지수(CPI)가 1년 전 같은 달보다 얼마나 올랐는지예요. 발표 전의 달이나 견줄 값이 없는 달은 비어 있어요." },
  { id: "krjob", group: "물가 · 고용", name: "한국 실업률", unit: "%", digits: 1, kind: "month", src: ECOS, note: "일할 뜻이 있는 사람 중 일자리를 못 구한 사람의 비율이에요. 계절에 따른 오르내림을 뺀 값이에요." },
  { id: "usjob", group: "물가 · 고용", name: "미국 실업률", unit: "%", digits: 1, kind: "month", src: BLS, note: "연준이 금리를 정할 때 물가와 함께 보는 지표예요. 계절에 따른 오르내림을 뺀 값이에요." }
];

/** 값을 공개 파일에 옮겨 적을 수 없는 지수. TradingView가 누구나 붙여 쓰게 둔 위젯으로 보여줘요
 * instead: 이 지표의 값을 직접 받게 되면 위젯을 안 보여줘요 */
export const EMBEDS = [
  { id: "spx", group: "주식", name: "S&P 500", symbol: "FOREXCOM:SPXUSD", note: "미국 대표 기업 500곳" },
  { id: "ndx", group: "주식", name: "나스닥 100", symbol: "FOREXCOM:NSXUSD", note: "나스닥의 큰 기업 100곳" },
  { id: "ksic", group: "주식", name: "코스피", symbol: "INDEX:KSIC", note: "한국 유가증권시장 전체", instead: "kospi" },
  { id: "vix", group: "주식", name: "VIX", symbol: "CAPITALCOM:VIX", note: "변동성 지수. 높을수록 불안" },
  { id: "dxy", group: "환율", name: "달러인덱스", symbol: "INDEX:DXY", note: "주요 6개 통화 대비 달러 가치" },
  { id: "xau", group: "원자재 · 비트코인", name: "국제 금", symbol: "OANDA:XAUUSD", note: "1온스(약 31.1g), 달러" }
];

/** 일정의 종류 */
export const EVENT_KINDS = { rate: "금리", stat: "물가 · 고용 · GDP", earn: "실적" };
