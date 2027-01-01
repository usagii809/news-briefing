# 바탕 지도

기사 속 지도(`map`)의 바탕이에요. 열다섯 장을 미리 만들어 `src/maps/*.json`에 뒀어요. 그날 무엇을 칠하고 찍을지는 뉴스 파일에 적어요 ([figures.md](figures.md#지도-map)).

| 지도 | 자료 | 조건 |
|---|---|---|
| 서울 · 수도권 · 전국 | [vuski/admdongkor](https://github.com/vuski/admdongkor) ver20261001 (통계청 SGIS의 행정동 경계를 가공) | SGIS는 공공누리 제1유형, 가공물은 CC BY 4.0. **출처를 꼭 표시** (그림 밑에 적어요) |
| 나머지 | [Natural Earth](https://www.naturalearthdata.com) 1:10m, 나라 경계는 한국 시점 파일(`_kor`) | 퍼블릭 도메인 |

본 데이터는 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr)에서 공공누리 제1유형으로 개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor, https://github.com/vuski/admdongkor), CC BY 4.0으로 배포됩니다. 이 앱에서는 시군구와 시도로 합치고 선을 단순하게 줄였어요.

- 크림반도는 우크라이나로, 독도는 경북으로 칠해요. 크림은 Natural Earth의 주 경계 파일에 러시아로 돼 있어서 만들 때 바꿔요
- 전선 · 점령지 · 영해는 없어요. 경계는 화면에 맞게 줄인 것이라 거리나 면적을 재는 데 쓰지 않아요
- 미국 지도에는 알래스카와 하와이가 없어요
- 행정구역이 바뀌면(구 신설, 통합 등) 다시 만들어요. 지금은 2026년 10월 1일 기준

## 다시 만들기

자료와 도구는 커서 레포에 넣지 않아요. 바깥 폴더(예: `../geo`)에서:

```sh
npm init -y && npm i mapshaper d3-geo d3-geo-projection topojson-server topojson-client topojson-simplify polylabel
# admdongkor의 최신 HangJeongDong_*.geojson을 adm.geojson으로,
# nvkelso/natural-earth-vector의 geojson 폴더에서 ne_10m_admin_0_countries_kor · ne_10m_admin_1_states_provinces · ne_10m_populated_places를 받아 두고
npx mapshaper adm.geojson -each 'k=sidonm+"|"+sggnm' -dissolve2 k copy-fields=sidonm,sggnm gap-fill-area=0.05km2 -simplify weighted 12% keep-shapes -clean -o sgg.json format=geojson precision=0.00001
npx mapshaper sgg.json -dissolve2 sidonm -o sido.json format=geojson
```

그다음 레포에서 `node scripts/make-maps.mjs ../geo` → `npm test`. 이름과 손으로 적은 장소는 `scripts/map-names.mjs`.
