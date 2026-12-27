const key = (process.env.KEY || "").trim();
console.log("key length>20:", key.length > 20, "encoded form:", key.includes("%"));
const k = key.includes("%") ? key : encodeURIComponent(key);
const get = async (name, url) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); const t = await r.text(); console.log("==", name, r.status, r.headers.get("content-type"), t.length); return t; } catch (e) { console.log("==", name, "error", e.name, e.cause?.code || ""); return ""; } };
const safe = (t) => t.replaceAll(key, "***").replaceAll(k, "***");
const air = await get("air", `https://apis.data.go.kr/B552584/ArpltnInforInqireSvc/getCtprvnRltmMesureDnsty?serviceKey=${k}&returnType=json&numOfRows=1000&pageNo=1&sidoName=${encodeURIComponent("전국")}&ver=1.3`);
try { const j = JSON.parse(air), it = j.response.body.items; console.log(JSON.stringify(j.response.header), j.response.body.totalCount, it.length); console.log(JSON.stringify(it.slice(0, 3)));
 const by = {}; for (const x of it) (by[x.sidoName] ||= []).push(`${x.stationName}|${x.mangName}|${x.pm10Value}|${x.pm25Value}|${x.dataTime}`); for (const s in by) console.log("#", s, by[s].length, by[s].join(" ; ")); } catch (e) { console.log(safe(air.slice(0, 800))); }
for (const op of ["getPwnStatus"]) { const t = await get(op, `https://apis.data.go.kr/1360000/WthrWrnInfoService/${op}?serviceKey=${k}&numOfRows=10&pageNo=1&dataType=JSON`); console.log(safe(t.slice(0, 6000))); }
const st = await get("stations", "https://www.airkorea.or.kr/web/stationInfo?pMENU_NO=93");
const txt = st.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
for (const c of ["수원시", "춘천시", "강릉시", "청주시", "전주시", "포항시", "창원시", "제주시"]) { const re = new RegExp(`.{40}${c}.{30}`, "g"); console.log("@", c, (txt.match(re) || []).join(" || ")); }
