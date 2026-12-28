# 기사 속 그림 형식

`news/날짜.json`의 기사 하나에 `figs` 목록(1~4개)으로 넣어요. 앱이 색과 글꼴에 맞춰 그리고, 모양이 틀리면 `node scripts/check-news.mjs 날짜`가 알려줘요 (`scripts/figs.mjs`).

## 모든 그림에 쓰는 칸

| 칸 | 뜻 |
|---|---|
| `type` | 아래 열 가지 중 하나 |
| `title` | 그림에서 알 수 있는 것 한 줄 |
| `source` | 자료 출처. 화면에 "자료: …"로 보여요 |
| `after` | 몇 번째 문단 뒤에 넣을지 (1부터. 문단은 빈 줄로 나뉘어요) |
| `note` | 제목 밑. 무엇의 수치인지, 기준일, 단위 (없어도 돼요) |
| `desc` | 그림 밑. 그림을 읽는 법이나 낯선 말의 뜻, 150자까지 (없어도 돼요) |

숫자를 쓰는 그림은 `unit`(예: `%`, `억 원`, `석`)을 넣을 수 있어요. 숫자 바로 뒤에 붙어요. 값은 글자가 아니라 숫자로 써요.

목록의 제목 앞에는 아이콘이 붙어요: `timeline` · `flow` · `route`는 그림 아이콘, 나머지는 도표 아이콘.

## 열 가지

| `type` | 그림 | 칸 |
|---|---|---|
| `bars` | 가로 막대 | `rows: [{ name, value }]` 2~25개, `sign: true`면 오른 값에 +, `base: { name, value }`는 기준선 |
| `cols` | 세로 막대 | `rows: [{ name, value }]` 2~8개 (시간 순서), `sign` |
| `line` | 선 | `x: ["1월", …]` 3개부터, `lines: [{ name, values }]` 1~3개. `values` 개수는 `x`와 같게, 간격도 고르게 |
| `slope` | 기울기 (X자 교차) | `x: ["올해", "내년"]` 2개, `lines: [{ name, values }]` 2~4개. `name`은 7자까지, `values`는 2개. 뒤의 값이 전망치면 `guess: true` (점선과 빈 원). 두 때 사이에 순위가 뒤바뀐 짝이 있어야 해요 |
| `share` | 비율 막대 | `rows: [{ name, value }]` 2~6개. 전체를 빠짐없이. `%`면 합이 100 |
| `change` | 전후 비교 | `from: { name, value }`, `to: { name, value }`. 차이는 앱이 계산해서, 두 값이 1.5배 안으로 비슷할 때만 화살표 위에 적어요 (자리가 없으면 나중 값 아래) |
| `timeline` | 타임라인 | `rows: [{ when, what, state }]` 2~12개. `state`는 지남 · 지금 · 예정 |
| `flow` | 흐름도 | `steps: [{ title, sub, now }]` 차례대로, `cases: [{ when, steps }]` 조건별로 2~5개. 하나만 써도 돼요. `now: true`는 지금 할 일이나 핵심 단계 |
| `route` | 노선도 | `stops: [{ name, sub, state }]` 2~30개. `state`는 운행 · 공사 · 계획 |
| `table` | 비교표 | `cols: ["가", "나"]` 2~3개, `rows: [{ name, cells }]` 1~8개. `cells` 개수는 `cols`와 같게 |

```json
"figs": [
  { "type": "cols", "title": "하락 폭이 커졌어요", "note": "한 주 전 대비", "unit": "%", "sign": true, "after": 1, "source": "한국부동산원",
    "rows": [{ "name": "12월 둘째 주", "value": -0.1 }, { "name": "12월 셋째 주", "value": -0.11 }] }
]
```
