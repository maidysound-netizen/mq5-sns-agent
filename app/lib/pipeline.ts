// 실행 한 번의 단계·데이터 모양. 화면(브라우저)과 서버가 함께 쓴다.

import type { AccountId, PurposeId } from "./options";

export const LANGS = ["ko", "en", "ja"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_LABEL: Record<Lang, string> = { ko: "한국어", en: "영어", ja: "일본어" };

export const STAGES = [
  { n: 0, name: "접수", agent: "PM", model: "—", what: "주제·계정·글 성격 확인" },
  { n: 1, name: "문안·번역", agent: "writer · translator", model: "opus", what: "한국어 카드 7장과 캡션, 영어·일본어 번역" },
  { n: 2, name: "문안 검수", agent: "judge", model: "opus", what: "사실·오탈자·말투·번역 판정 (읽기만)" },
  { n: 3, name: "디자인 설계", agent: "card-designer", model: "opus", what: "색·그림·배치 설계서" },
  { n: 4, name: "카드 구현", agent: "card-builder", model: "sonnet", what: "설계서대로 3개 언어 카드 명세 → PNG" },
  { n: 5, name: "교차 검증", agent: "card-verifier", model: "opus", what: "문구와 카드 글자 대조 (읽기만)" },
  { n: 6, name: "최종 검수", agent: "judge", model: "opus", what: "그림까지 보고 공개 가능 판정 (읽기만)" },
  { n: 7, name: "승인", agent: "사람", model: "—", what: "게시될 내용 미리보기 (게시는 안 함)" },
] as const;

// 카드 색 조합. 디자이너는 이 중에서 고른다(아무 색이나 만들면 글씨가 안 보일 수 있어서).
export const THEMES = {
  night: { label: "밤하늘", bgTop: "#24214a", bgBottom: "#15132c", accent: "#d8b46a", text: "#f3e9d2", muted: "#b9b3d6" },
  dawn: { label: "새벽", bgTop: "#3b2440", bgBottom: "#1d1224", accent: "#e8a7a0", text: "#f8e8e4", muted: "#cdb2bd" },
  forest: { label: "숲", bgTop: "#1f3a32", bgBottom: "#10201b", accent: "#c9d79a", text: "#eef1e2", muted: "#a9bcae" },
  paper: { label: "종이", bgTop: "#f6efe2", bgBottom: "#ebe0cc", accent: "#9a5b2e", text: "#2b2118", muted: "#6b5a49" },
} as const;
export type ThemeId = keyof typeof THEMES;

// 카드 가운데 선 그림. 디자이너는 이 목록에서만 고른다.
export const ICONS = [
  "moon", "sparkles", "cup", "lamp", "book", "bed", "phone", "clock",
  "heart", "leaf", "sun", "drop", "pencil", "check", "snow", "bulb", "star", "walk",
] as const;
export type IconId = (typeof ICONS)[number];

export type Card = { title: string; body: string };
export type Draft = { cards: Card[]; caption: string; hashtags: string[] };
export type Drafts = Record<Lang, Draft>;

export type Issue = { lang: Lang; card: number; problem: string; fix: string };
export type Review = { verdict: "PASS" | "FIX"; summary: string; issues: Issue[] };

export type Design = {
  theme: ThemeId;
  chips: Record<Lang, string>;
  reason: string;
  cards: { icon: IconId; titleSize: "md" | "lg"; note: string }[];
};

export type CardSpec = {
  index: number;
  title: string;
  body: string;
  icon: IconId;
  titleSize: "md" | "lg";
};
export type CardSet = { chip: string; cards: CardSpec[] };
export type Build = { theme: ThemeId; sets: Record<Lang, CardSet> };

export type Verify = {
  verdict: "PASS" | "FIX" | "REDO";
  summary: string;
  issues: Issue[];
  toolCheck: { mismatches: string[] };
};

export type Final = { verdict: "PASS" | "HOLD"; summary: string; notes: string[] };

export type StepLog = {
  stage: number;
  label: string;
  agent: string;
  model: string;
  seconds: number;
  tokens: number;
  costUsd: number;
  result: string;
};

export type RunInput = { topic: string; account: AccountId; purpose: PurposeId };

// 단계 서버로 보내는 요청
export type StageRequest =
  | { stage: 1; part: "write"; input: RunInput; previous?: Draft; review?: Review }
  | { stage: 1; part: "translate"; input: RunInput; draft: Draft; previous?: Omit<Drafts, "ko">; review?: Review }
  | { stage: 2; input: RunInput; drafts: Drafts }
  | { stage: 3; input: RunInput; draft: Draft }
  | { stage: 4; drafts: Drafts; design: Design; verify?: Verify }
  | { stage: 5; drafts: Drafts; design: Design; build: Build }
  | { stage: 6; input: RunInput; drafts: Drafts; build: Build };

export type StageResult =
  | { ok: true; stage: 1; drafts: Partial<Drafts>; log: StepLog }
  | { ok: true; stage: 2; review: Review; log: StepLog }
  | { ok: true; stage: 3; design: Design; log: StepLog }
  | { ok: true; stage: 4; build: Build; log: StepLog }
  | { ok: true; stage: 5; verify: Verify; log: StepLog }
  | { ok: true; stage: 6; final: Final; log: StepLog }
  | { ok: false; error: string };

// 카드 그림 주소에 넣는 데이터
export type CardImage = {
  lang: Lang;
  theme: ThemeId;
  chip: string;
  title: string;
  body: string;
  icon: IconId;
  titleSize: "md" | "lg";
  index: number;
  total: number;
};

export function encodeCard(c: CardImage): string {
  const bytes = new TextEncoder().encode(JSON.stringify(c));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeCard(s: string): CardImage {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  const c = JSON.parse(new TextDecoder().decode(bytes)) as CardImage;
  return { ...c, lang: LANGS.includes(c.lang) ? c.lang : "ko" };
}

export function cardImageOf(build: Build, lang: Lang, i: number): CardImage {
  const set = build.sets[lang];
  const c = set.cards[i];
  return {
    lang,
    theme: build.theme,
    chip: set.chip,
    title: c.title,
    body: c.body,
    icon: c.icon,
    titleSize: c.titleSize,
    index: i,
    total: set.cards.length,
  };
}
