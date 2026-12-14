// 새 실행 폼과 서버가 함께 쓰는 선택지. 서버는 이 목록에 없는 값을 받지 않는다.
export const ACCOUNTS = [
  { id: "tarot", handle: "@account", label: "타로 계정", voice: "차분하고 다정한 밤 분위기, 존댓말" },
  { id: "main", handle: "@account", label: "메인 계정", voice: "만드는 사람의 작업 일지 말투, 짧고 담백하게" },
] as const;

export const PURPOSES = [
  { id: "info", label: "정보", rule: "정보 글이다. 홍보·앱 언급을 넣지 않는다." },
  { id: "promo", label: "홍보", rule: "홍보 글이다. 과장 광고 표현은 쓰지 않는다." },
  { id: "lesson", label: "교재", rule: "학교 교재용 정보 글이다. 홍보·앱 언급을 넣지 않는다." },
] as const;

export type AccountId = (typeof ACCOUNTS)[number]["id"];
export type PurposeId = (typeof PURPOSES)[number]["id"];

export const TOPIC_MAX = 40;

export type DraftCard = { title: string; body: string };
export type Draft = {
  cards: DraftCard[];
  caption: string;
  hashtags: string[];
};
export type DraftResponse =
  | { ok: true; draft: Draft; seconds: number; costUsd: number; tokens: number }
  | { ok: false; error: string };
