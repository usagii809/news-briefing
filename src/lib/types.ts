/** 뉴스 한 건. 용어도 같은 모양이에요 (cat이 "용어") */
export interface Item {
  cat: string;
  title: string;
  brief?: string;
  body: string;
  why?: string;
  source?: string;
  url?: string;
  published?: string;
  kind?: string;
  unverified?: string;
  tags?: string[];
  /** 요약한 시각. 그날 파일의 updatedAt과 다를 때만 있어요 (올릴 때 scripts/stamp-written.mjs가 적어요) */
  written?: string;
  /** 어려운 소식의 배경 설명 */
  bg?: string;
  /** 밑줄을 그을 용어 이름 (문맥이 맞는 것만). 없으면 글자로만 찾아요: 예전에 스크랩한 기사 */
  terms?: string[];
  /** 이어진 소식: 같은 사건을 다룬 다른 날 기사 (최신이 먼저, 배포할 때 찾아둬요) */
  rel?: Seen[];
  /** 본문 사이에 넣는 그림 */
  figs?: Fig[];
  /** 올린 뒤에 달라진 내용. 본문은 그대로 두고 그 문장에 *를 붙여요 (docs/updates.md) */
  updates?: Update[];
  /** 누리꾼 의견. 빈 목록 = 찾아봤지만 쓸 만한 의견이 없음, 칸이 없음 = 안 찾아봄 (docs/voices.md) */
  voices?: Voice[];
  /** 용어만: 영어를 읽는 법 */
  say?: string;
  /** 용어만: 한자 (한자어가 아닌 부분은 한글 그대로) */
  hanja?: string;
  /** 용어만: 본문에서 같은 뜻으로 쓰는 다른 표기 */
  aka?: string[];
  /** 용어만: 용어집 분야. 없으면 그 용어가 나온 기사의 분야 */
  fields?: string[];
  /** 꼭 볼 소식 순서 (1부터) */
  top?: number;
}

/** 나중에 달라진 내용. at = 본문의 그 문장 그대로, date = 확인한 날 */
export interface Update { at: string; date: string; text: string; source: string }

/** 누리꾼 의견 하나. date = 의견이 올라온 날, where = 커뮤니티 이름, url = 그 글 */
export interface Voice { date: string; text: string; where: string; url: string }

export interface Row { name: string; value: number }
export interface Step { title: string; sub?: string; now?: boolean; /** scripts/fig-icons.mjs의 이름 */ icon?: string }
/** 관계도의 한쪽. what = 그 화살표가 뜻하는 것 */
export interface Node { name: string; what: string; icon?: string }
/** 지도의 장소. at(위도, 경도)은 바탕 지도에 없는 곳만 */
export interface Spot { name: string; what?: string; kind: "장소" | "사고" | "공격"; at?: [number, number]; in?: string }
export interface MapKey { name: string; areas: string[]; /** 그 지역의 일부만 해당하면 true (빗금) */ partly?: boolean }
/** 바탕 지도 = src/maps/*.json (scripts/make-maps.mjs) */
export interface BaseMap {
  name: string; w: number; h: number; by: string;
  proj: { flat: boolean; turn: number; tall: number; k: number; x: number; y: number };
  areas: { n: string; d: string; c: [number, number]; r: number }[];
  back?: { n: string; d: string; c: [number, number]; r: number }[];
  groups?: Record<string, string[]>;
  places: Record<string, [number, number]>;
  seas?: { n: string; c: [number, number] }[];
}
/** 기사 속 그림. after = 몇 번째 문단 뒤에 넣을지 (1부터). 모양 검사는 scripts/figs.mjs, 설명은 docs/figures.md */
export type Fig = { title: string; note?: string; /** 그림 밑 설명 */ desc?: string; source: string; after: number } & (
  | { type: "bars"; unit?: string; sign?: boolean; rows: Row[]; base?: Row }
  | { type: "cols"; unit?: string; sign?: boolean; rows: Row[] }
  | { type: "line"; unit?: string; x: string[]; lines: { name: string; values: number[] }[] }
  | { type: "slope"; unit?: string; x: string[]; lines: { name: string; values: number[] }[]; /** 뒤의 값이 전망치면 true */ guess?: boolean }
  | { type: "share"; unit?: string; rows: Row[] }
  | { type: "change"; unit?: string; from: Row; to: Row }
  | { type: "timeline"; rows: { when: string; what: string; state: "지남" | "지금" | "예정" }[] }
  | { type: "flow"; steps?: Step[]; cases?: { when: string; steps: Step[] }[] }
  | { type: "route"; stops: { name: string; sub?: string; state: "운행" | "공사" | "계획" }[] }
  | { type: "map"; map: string; /** 기준일 */ asof: string; zoom?: string[]; unit?: string; sign?: boolean; rows?: Row[]; keys?: MapKey[]; spots?: Spot[]; moves?: { from: string; to: string; what: string }[] }
  | { type: "links"; hub: { name: string; icon?: string; sub?: string }; from?: Node[]; to?: Node[] }
  | { type: "dots"; of: number; unit: string; icon?: string; rows: { name: string; on: number }[] }
  | { type: "spans"; /** 기준일 */ asof: string; rows: { name: string; parts: { from: string; to?: string; what: string; state: "지남" | "지금" | "예정" }[] }[] }
  | { type: "table"; cols: string[]; rows: { name: string; cells: string[] }[] }
);

/** 하루치 브리핑 = news/날짜.json */
export interface Briefing { date: string; headline: string; updatedAt: string; items: Item[] }

/** 어느 날의 어떤 소식 (기사 화면에서 다음 뉴스로 넘어갈 때 쓰는 순서) */
export interface Pick { date: string; item: Item }

export interface DayRef { date: string; headline: string; updatedAt: string; v: string }
/** 가장 최근에 확인한 하루치 달라진 내용. on = 확인한 날, list = 기사마다 (최신 기사가 먼저) */
export interface Changes { on: string; list: { date: string; title: string; notes: { text: string; source: string }[] }[] }
export interface NewsIndex { days: DayRef[]; months: { m: string; v: string }[]; terms: string; changed?: Changes }

export interface Saved { date: string; item: Item; at: string }
/** 용어가 나온 기사 (최신이 먼저, 배포할 때 찾아둬요) */
export interface Seen { date: string; title: string }
/** 용어집 묶음(terms.json)의 용어 하나. 숫자는 배포할 때 세어둬요 (scripts/news.mjs) */
export interface TermData extends Item {
  date: string;
  /** 최신 3건 */
  seen?: Seen[];
  /** 나온 기사 수 */
  n?: number;
  /** 최근 100일의 날짜별 기사 수 */
  on?: Record<string, number>;
  /** 용어집에 처음 들어온 날 */
  since?: string;
  /** 최근 7일과 그 앞 7일의 비중 차이 */
  rise?: number;
  /** 나온 뉴스 전부가 든 파일 (3건이 넘을 때만) */
  all?: string;
}
export interface Term extends TermData { name: string }
