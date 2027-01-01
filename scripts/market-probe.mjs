const S = "https://ecos.bok.or.kr/api";
const q = [
  ["기준금리 2018-04", `${S}/StatisticSearch/sample/json/kr/1/10/722Y001/D/20180416/20180425/0101000`],
  ["기준금리 2018-11", `${S}/StatisticSearch/sample/json/kr/1/10/722Y001/D/20181127/20181203/0101000`],
  ["기준금리 최근", `${S}/StatisticSearch/sample/json/kr/1/10/722Y001/D/20261123/20261130/0101000`],
  ["국고채3년", `${S}/StatisticSearch/sample/json/kr/1/10/817Y002/D/20261221/20261231/010200000`],
  ["CPI", `${S}/StatisticSearch/sample/json/kr/1/10/901Y009/M/202604/202612/0`],
  ["실업률", `${S}/StatisticSearch/sample/json/kr/1/10/901Y027/M/202606/202612/I61BC/I28B`],
  ["실업률 항목", `${S}/StatisticItemList/sample/json/kr/1/10/901Y027`],
  ["실업률 항목2", `${S}/StatisticItemList/sample/json/kr/11/20/901Y027`]
];
for (const [n, u] of q) {
  try {
    const j = await (await fetch(u, { signal: AbortSignal.timeout(30000) })).json();
    const r = j.StatisticSearch?.row?.map((x) => `${x.TIME}=${x.DATA_VALUE}(${x.ITEM_NAME1}/${x.ITEM_NAME2 ?? ""})`) || j.StatisticItemList?.row?.map((x) => `${x.GRP_NAME}:${x.ITEM_CODE}:${x.ITEM_NAME}:${x.CYCLE}:${x.START_TIME}-${x.END_TIME}`) || JSON.stringify(j).slice(0, 200);
    console.log("probe", n, Array.isArray(r) ? r.join(" ") : r);
  } catch (e) { console.log("probe", n, e.name); }
}
