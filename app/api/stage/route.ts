import { ACCOUNTS, PURPOSES, TOPIC_MAX } from "@/app/lib/options";
import { AgentError, runAgent, type AgentModel } from "@/app/lib/agent";
import {
  ICONS,
  LANGS,
  LANG_LABEL,
  THEMES,
  cardImageOf,
  type Build,
  type Design,
  type Draft,
  type Drafts,
  type Final,
  type Lang,
  type Review,
  type RunInput,
  type StageRequest,
  type StageResult,
  type StepLog,
  type Verify,
} from "@/app/lib/pipeline";
import { renderCardBase64 } from "@/app/lib/render";

// 함수 1번 = 에이전트 1번 (Vercel 함수 한 번은 300초까지). 단계 순서는 화면이 정한다.
export const maxDuration = 300;

const CARD_COUNT = 7;

// 언어별 길이 기준. 글자 수는 에이전트가 아니라 코드가 센다.
const LIMITS: Record<Lang, { line: number; body: number }> = {
  // 본문은 카드에서 한 줄에 들어가는 길이(끝 글자 하나만 다음 줄로 넘어가지 않게).
  ko: { line: 16, body: 24 },
  en: { line: 24, body: 44 },
  ja: { line: 16, body: 22 },
};

// ---------- 스키마 ----------
const LANG_ENUM = { type: "string", enum: [...LANGS] };

const ISSUES = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["lang", "card", "problem", "fix"],
    properties: {
      lang: LANG_ENUM,
      card: { type: "integer", description: "문제가 있는 카드 번호(1~7). 캡션·해시태그면 0" },
      problem: { type: "string" },
      fix: { type: "string", description: "어떻게 고치면 되는지 한 문장" },
    },
  },
};

const DRAFT = {
  type: "object",
  additionalProperties: false,
  required: ["cards", "caption", "hashtags"],
  properties: {
    cards: {
      type: "array",
      minItems: CARD_COUNT,
      maxItems: CARD_COUNT,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "body"],
        properties: {
          title: { type: "string", description: "큰 글씨. 2줄 이하. 줄바꿈은 \\n" },
          body: { type: "string", description: "작은 글씨 한 문장" },
        },
      },
    },
    caption: { type: "string", description: "인스타그램 캡션. 3~5문장" },
    hashtags: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 8 },
  },
};

const TRANSLATE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["en", "ja"],
  properties: { en: DRAFT, ja: DRAFT },
};

const REVIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["verdict", "summary", "issues"],
  properties: {
    verdict: { type: "string", enum: ["PASS", "FIX"] },
    summary: { type: "string", description: "판정 이유 한두 문장" },
    issues: ISSUES,
  },
};

const CHIPS = {
  type: "object",
  additionalProperties: false,
  required: [...LANGS],
  properties: {
    ko: { type: "string", description: "10자 이하" },
    en: { type: "string", description: "20자 이하" },
    ja: { type: "string", description: "10자 이하" },
  },
};

const DESIGN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["theme", "chips", "reason", "cards"],
  properties: {
    theme: { type: "string", enum: Object.keys(THEMES) },
    chips: { ...CHIPS, description: "카드 오른쪽 위 작은 라벨. 주제를 줄인 말을 세 언어로" },
    reason: { type: "string", description: "이 색 조합을 고른 이유 한 문장" },
    cards: {
      type: "array",
      minItems: CARD_COUNT,
      maxItems: CARD_COUNT,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["icon", "titleSize", "note"],
        properties: {
          icon: { type: "string", enum: [...ICONS] },
          titleSize: { type: "string", enum: ["md", "lg"], description: "제목이 짧으면 lg, 길면 md" },
          note: { type: "string", description: "이 그림을 고른 이유 짧게" },
        },
      },
    },
  },
};

const CARD_SET = {
  type: "object",
  additionalProperties: false,
  required: ["chip", "cards"],
  properties: {
    chip: { type: "string" },
    cards: {
      type: "array",
      minItems: CARD_COUNT,
      maxItems: CARD_COUNT,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["index", "title", "body", "icon", "titleSize"],
        properties: {
          index: { type: "integer" },
          title: { type: "string" },
          body: { type: "string" },
          icon: { type: "string", enum: [...ICONS] },
          titleSize: { type: "string", enum: ["md", "lg"] },
        },
      },
    },
  },
};

const BUILD_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["theme", "sets"],
  properties: {
    theme: { type: "string", enum: Object.keys(THEMES) },
    sets: {
      type: "object",
      additionalProperties: false,
      required: [...LANGS],
      properties: { ko: CARD_SET, en: CARD_SET, ja: CARD_SET },
    },
  },
};

const VERIFY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["verdict", "summary", "issues"],
  properties: {
    verdict: { type: "string", enum: ["PASS", "FIX", "REDO"], description: "FIX=몇 장만 고치면 됨, REDO=전체를 다시 만들어야 함" },
    summary: { type: "string" },
    issues: ISSUES,
  },
};

const FINAL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["verdict", "summary", "notes"],
  properties: {
    verdict: { type: "string", enum: ["PASS", "HOLD"], description: "PASS=공개해도 됨, HOLD=사람이 먼저 봐야 함" },
    summary: { type: "string" },
    notes: { type: "array", items: { type: "string" }, maxItems: 6 },
  },
};

// ---------- 도우미 ----------
function describe(input: RunInput) {
  const account = ACCOUNTS.find((a) => a.id === input.account)!;
  const purpose = PURPOSES.find((p) => p.id === input.purpose)!;
  return `주제: ${input.topic}\n계정 말투: ${account.voice}\n글 성격: ${purpose.rule}`;
}

function cardsText(draft: Draft) {
  return draft.cards
    .map((c, i) => `${i + 1}장\n  제목: ${c.title.replace(/\n/g, " / ")}\n  본문: ${c.body}`)
    .join("\n");
}

function draftText(lang: Lang, d: Draft) {
  return [`[${LANG_LABEL[lang]}]`, cardsText(d), `캡션: ${d.caption}`, `해시태그: ${d.hashtags.join(" ")}`].join("\n");
}

function issueLine(x: { lang: Lang; card: number; problem: string; fix: string }) {
  return `- ${LANG_LABEL[x.lang]} ${x.card ? `${x.card}장` : "캡션"}: ${x.problem} → ${x.fix}`;
}

function log(stage: number, label: string, agent: string, model: AgentModel, run: { seconds: number; tokens: number; costUsd: number }, result: string): StepLog {
  return {
    stage,
    label,
    agent,
    model: model === "claude-opus-5-5" ? "opus" : "sonnet",
    seconds: run.seconds,
    tokens: run.tokens,
    costUsd: run.costUsd,
    result,
  };
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

function validInput(input: unknown): input is RunInput {
  const i = input as RunInput | undefined;
  return (
    !!i &&
    typeof i.topic === "string" &&
    i.topic.trim().length > 0 &&
    i.topic.length <= TOPIC_MAX &&
    ACCOUNTS.some((a) => a.id === i.account) &&
    PURPOSES.some((p) => p.id === i.purpose)
  );
}

// 도구: 카드 명세 글자가 문안·설계서와 똑같은지 문자 그대로 비교한다.
// 도구 compareBuild: 문안·설계서와 카드 명세를 문자 그대로 비교해 불일치 목록을 낸다.
function compareBuild(drafts: Drafts, design: Design, build: Build): string[] {
  const out: string[] = [];
  if (build.theme !== design.theme) out.push(`색 조합이 설계서(${design.theme})와 다릅니다: ${build.theme}`);
  for (const lang of LANGS) {
    const set = build.sets[lang];
    const L = LANG_LABEL[lang];
    if (!set) {
      out.push(`${L} 카드가 없습니다.`);
      continue;
    }
    if (set.cards.length !== CARD_COUNT) out.push(`${L} 카드 수가 ${set.cards.length}장입니다(7장이어야 함).`);
    if (set.chip !== design.chips[lang]) out.push(`${L} 라벨이 설계서와 다릅니다: "${set.chip}" ≠ "${design.chips[lang]}"`);
    set.cards.forEach((c, i) => {
      const d = drafts[lang].cards[i];
      const g = design.cards[i];
      if (!d || !g) return;
      if (norm(c.title) !== norm(d.title)) out.push(`${L} ${i + 1}장 제목이 문안과 다릅니다: "${norm(c.title)}" ≠ "${norm(d.title)}"`);
      if (norm(c.body) !== norm(d.body)) out.push(`${L} ${i + 1}장 본문이 문안과 다릅니다: "${c.body}" ≠ "${d.body}"`);
      if (c.icon !== g.icon) out.push(`${L} ${i + 1}장 그림이 설계서와 다릅니다: ${c.icon} ≠ ${g.icon}`);
      if (c.titleSize !== g.titleSize) out.push(`${L} ${i + 1}장 제목 크기가 설계서와 다릅니다: ${c.titleSize} ≠ ${g.titleSize}`);
    });
  }
  return out;
}

// ---------- 단계 ----------
async function stage1Write(req: Extract<StageRequest, { part: "write" }>): Promise<StageResult> {
  const model: AgentModel = "claude-opus-5-5";
  const koIssues = req.review?.issues.filter((x) => x.lang === "ko") ?? [];
  const revising = !!req.previous && koIssues.length > 0;
  const prompt = [
    describe(req.input),
    "",
    "인스타그램 캐러셀 카드 7장의 한국어 문구를 써라.",
    "1장은 표지(주제를 끌어당기는 한 마디), 2~6장은 핵심 내용 5가지(제목 앞에 ①~⑤), 7장은 마무리(저장·실천 권유).",
    `제목은 2줄 이하·한 줄 ${LIMITS.ko.line}자 이하, 본문은 ${LIMITS.ko.body}자 이하.`,
    "사실이 아닌 1인칭 경험담, 확인되지 않은 수치, 의학적 단정은 쓰지 않는다.",
    ...(revising
      ? [
          "",
          "아래는 네가 먼저 쓴 문안과 검수자의 지적이다. 지적을 모두 반영해 고친 전체 결과를 다시 내라. 지적받지 않은 부분은 그대로 둔다.",
          draftText("ko", req.previous!),
          `검수 의견: ${req.review!.summary}`,
          ...koIssues.map(issueLine),
        ]
      : []),
  ].join("\n");
  const run = await runAgent<Draft>({
    name: "writer",
    model,
    system: "너는 SNS 카드뉴스 글쓰기 담당(writer)이다. 짧고 정확한 한국어로 쓴다. 문구만 쓰고, 번역·디자인은 하지 않는다.",
    prompt,
    schema: DRAFT,
  });
  return {
    ok: true,
    stage: 1,
    drafts: { ko: run.output },
    log: log(1, revising ? "문안 고침" : "문안", "writer", model, run, revising ? "검수 의견 반영해 다시 씀" : "한국어 카드 7장 + 캡션"),
  };
}

async function stage1Translate(req: Extract<StageRequest, { part: "translate" }>): Promise<StageResult> {
  const model: AgentModel = "claude-opus-5-5";
  const issues = req.review?.issues.filter((x) => x.lang !== "ko") ?? [];
  const revising = !!req.previous && !!req.review;
  const run = await runAgent<Omit<Drafts, "ko">>({
    name: "translator",
    model,
    system:
      "너는 SNS 카드뉴스 번역 담당(translator)이다. 한국어 문안을 그 나라 사람이 쓴 것처럼 자연스러운 영어와 일본어로 옮긴다. 뜻을 더하거나 빼지 않고, 사실을 새로 넣지 않는다.",
    prompt: [
      describe(req.input),
      "",
      "아래 한국어 카드 7장과 캡션을 영어(en)와 일본어(ja)로 옮겨라.",
      "카드 수·순서·뜻을 그대로 지키고, 2~6장 제목 앞의 ①~⑤도 그대로 둔다. 제목 줄바꿈은 \\n.",
      `영어: 제목 2줄 이하·한 줄 ${LIMITS.en.line}자 이하, 본문 ${LIMITS.en.body}자 이하. 일본어: 제목 2줄 이하·한 줄 ${LIMITS.ja.line}자 이하, 본문 ${LIMITS.ja.body}자 이하, 계정 말투가 존댓말이면 です・ます체.`,
      "캡션은 그 언어 인스타그램에 맞게 자연스럽게 옮기고, 해시태그는 그 언어 사용자가 실제로 쓰는 말로 3~8개.",
      "",
      draftText("ko", req.draft),
      ...(revising
        ? [
            "",
            "아래는 네가 먼저 옮긴 번역과 검수자의 지적이다. 한국어 문안이 바뀌었으면 새 한국어를 따르고, 지적을 모두 반영해 두 언어 전체를 다시 내라.",
            draftText("en", req.previous!.en),
            draftText("ja", req.previous!.ja),
            ...issues.map(issueLine),
          ]
        : []),
    ].join("\n"),
    schema: TRANSLATE_SCHEMA,
  });
  return {
    ok: true,
    stage: 1,
    drafts: run.output,
    log: log(1, revising ? "번역 고침" : "번역", "translator", model, run, revising ? "검수 의견 반영해 다시 번역" : "영어·일본어 카드 7장 + 캡션"),
  };
}

// 도구 countLengths: 글자 수는 에이전트가 세지 않고 코드가 센다. 언어별 길이 기준을 넘은 곳 목록.
function countLengths(drafts: Drafts): string {
  return LANGS.map((lang) => {
    const lim = LIMITS[lang];
    const over = drafts[lang].cards.flatMap((c, i) => {
      const lines = c.title.split("\n");
      const bad: string[] = [];
      if (lines.length > 2) bad.push(`${i + 1}장 제목 ${lines.length}줄`);
      lines.forEach((l) => l.length > lim.line && bad.push(`${i + 1}장 제목 한 줄 ${l.length}자(기준 ${lim.line})`));
      if (c.body.length > lim.body) bad.push(`${i + 1}장 본문 ${c.body.length}자(기준 ${lim.body})`);
      return bad;
    });
    return `${LANG_LABEL[lang]}: ${over.length ? over.join(", ") : "기준 안"}`;
  }).join("\n");
}

async function stage2(req: Extract<StageRequest, { stage: 2 }>): Promise<StageResult> {
  const model: AgentModel = "claude-opus-5-5";
  const lengths = countLengths(req.drafts);
  const run = await runAgent<Review>({
    name: "judge",
    model,
    system:
      "너는 SNS 게시물 검수자(judge)다. 읽고 판정만 한다. 직접 고쳐 쓰지 않는다. 정말 고쳐야 할 문제가 있을 때만 FIX를 준다.",
    prompt: [
      describe(req.input),
      "",
      "아래 한국어 문안과 영어·일본어 번역을 검수하라.",
      "기준: ① 사실 오류·확인 안 된 수치 ② 의학적 단정 ③ 사실이 아닌 1인칭 경험담 ④ 오탈자·어색한 문장 ⑤ 글 성격 위반(정보·교재 글에 홍보) ⑥ 번역이 한국어와 뜻이 다르거나 부자연스러움 ⑦ 길이 기준 초과.",
      "",
      ...LANGS.map((l) => draftText(l, req.drafts[l])),
      "",
      "도구가 센 길이 기준 초과:",
      lengths,
    ].join("\n"),
    schema: REVIEW_SCHEMA,
  });
  return {
    ok: true,
    stage: 2,
    review: run.output,
    log: log(2, "문안 검수", "judge", model, run, `${run.output.verdict}${run.output.issues.length ? ` · 지적 ${run.output.issues.length}건` : ""}`),
  };
}

async function stage3(req: Extract<StageRequest, { stage: 3 }>): Promise<StageResult> {
  const model: AgentModel = "claude-opus-5-5";
  const themes = Object.entries(THEMES)
    .map(([id, t]) => `- ${id}(${t.label}): 배경 ${t.bgTop}→${t.bgBottom}, 강조 ${t.accent}, 글자 ${t.text}`)
    .join("\n");
  const run = await runAgent<Design>({
    name: "card-designer",
    model,
    system:
      "너는 카드 디자인 설계 담당(card-designer)이다. 설계서만 쓴다. 문구를 바꾸거나 그림 파일을 만들지 않는다.",
    prompt: [
      describe(req.input),
      "",
      "아래 카드 7장의 디자인 설계서를 써라. 같은 디자인으로 한국어·영어·일본어 카드를 만든다. 카드는 1080×1350, 가운데에 선 그림 하나, 그 아래 제목(명조)과 본문(고딕)이 들어간다.",
      "색 조합은 하나만 골라 모든 카드에 쓴다. 주제 분위기에 맞는 것을 고른다.",
      themes,
      `선 그림은 이 목록에서만 고른다: ${ICONS.join(", ")}`,
      "장마다 내용에 맞는 그림을 고르고, 같은 그림이 3번 넘게 반복되지 않게 한다.",
      "라벨(chips)은 주제를 줄인 말을 한국어·영어·일본어로 쓴다.",
      "",
      cardsText(req.draft),
    ].join("\n"),
    schema: DESIGN_SCHEMA,
  });
  const design = run.output;
  return {
    ok: true,
    stage: 3,
    design,
    log: log(3, "디자인 설계", "card-designer", model, run, `${THEMES[design.theme]?.label ?? design.theme} · 라벨 "${design.chips.ko}"`),
  };
}

async function stage4(req: Extract<StageRequest, { stage: 4 }>): Promise<StageResult> {
  const model: AgentModel = "claude-sonnet-5-5";
  const retry = !!req.verify;
  const run = await runAgent<Build>({
    name: "card-builder",
    model,
    system:
      "너는 카드 구현 담당(card-builder)이다. 문안과 설계서를 그대로 옮겨 카드 명세를 만든다. 문구·그림·색을 마음대로 바꾸지 않는다. 그림 파일은 도구가 이 명세로 그린다.",
    prompt: [
      "언어별 문안(글자는 한 글자도 바꾸지 말고 그대로 옮긴다. 줄바꿈 \\n도 그대로):",
      JSON.stringify(Object.fromEntries(LANGS.map((l) => [l, req.drafts[l].cards]))),
      "",
      "설계서(세 언어 모두 같은 색·그림·제목 크기, 라벨은 언어별 chips):",
      JSON.stringify({ theme: req.design.theme, chips: req.design.chips, cards: req.design.cards.map((c) => ({ icon: c.icon, titleSize: c.titleSize })) }),
      "",
      "한국어(ko)·영어(en)·일본어(ja) 카드 7장씩 명세를 만들어라. index는 0부터 6까지.",
      ...(retry
        ? ["", "교차 검증에서 아래 문제가 나왔다. 모두 고쳐서 다시 내라.", ...req.verify!.toolCheck.mismatches, ...req.verify!.issues.map(issueLine)]
        : []),
    ].join("\n"),
    schema: BUILD_SCHEMA,
    maxBudgetUsd: 0.3,
  });
  const build: Build = {
    theme: run.output.theme,
    sets: Object.fromEntries(
      LANGS.map((l) => [l, { ...run.output.sets[l], cards: run.output.sets[l].cards.map((c, i) => ({ ...c, index: i })) }]),
    ) as Build["sets"],
  };
  return {
    ok: true,
    stage: 4,
    build,
    log: log(4, retry ? "카드 다시 구현" : "카드 구현", "card-builder", model, run, "카드 명세 7장 × 3개 언어 → PNG"),
  };
}

async function stage5(req: Extract<StageRequest, { stage: 5 }>): Promise<StageResult> {
  // 세팅 비교 실험용: VERIFIER_MODEL=claude-sonnet-5-5 이면 검증자를 sonnet으로 돌린다(기본 opus).
  const model: AgentModel = process.env.VERIFIER_MODEL === "claude-sonnet-5-5" ? "claude-sonnet-5-5" : "claude-opus-5-5";
  const mismatches = compareBuild(req.drafts, req.design, req.build);
  const run = await runAgent<Omit<Verify, "toolCheck">>({
    name: "card-verifier",
    model,
    system:
      "너는 교차 검증 담당(card-verifier)이다. 읽고 판정만 한다. 고치지 않는다. 도구 비교 결과에 불일치가 있으면 PASS를 줄 수 없다.",
    prompt: [
      "문안과 설계서, 그리고 구현된 세 언어 카드 명세를 대조하라.",
      "확인할 것: 문구가 그대로 옮겨졌는지, 설계서의 그림·크기·색·라벨을 따랐는지, 그림이 각 장 내용과 어울리는지, 세 언어 카드의 장 순서가 서로 맞는지.",
      "",
      "설계서:",
      JSON.stringify(req.design),
      "",
      "카드 명세:",
      JSON.stringify(req.build),
      "",
      `도구가 문안과 문자 그대로 비교한 결과: ${mismatches.length ? mismatches.join(" / ") : "불일치 없음"}`,
    ].join("\n"),
    schema: VERIFY_SCHEMA,
  });
  const verdict = mismatches.length && run.output.verdict === "PASS" ? "FIX" : run.output.verdict;
  const verify: Verify = { ...run.output, verdict, toolCheck: { mismatches } };
  return {
    ok: true,
    stage: 5,
    verify,
    log: log(5, "교차 검증", "card-verifier", model, run, `${verdict} · 도구 불일치 ${mismatches.length}건`),
  };
}

async function stage6(req: Extract<StageRequest, { stage: 6 }>): Promise<StageResult> {
  const model: AgentModel = "claude-opus-5-5";
  // 도구: 세 언어 카드 21장을 실제 PNG로 그려서 검수자에게 보여 준다.
  const images = await Promise.all(
    LANGS.flatMap((lang) =>
      req.build.sets[lang].cards.map(async (_, i) => ({
        mediaType: "image/png" as const,
        base64: await renderCardBase64(cardImageOf(req.build, lang, i), 432),
      })),
    ),
  );
  const run = await runAgent<Final>({
    name: "judge-final",
    model,
    system: "너는 공개 전 최종 검수자(judge)다. 실제 카드 그림까지 보고 판정만 한다. 고치지 않는다.",
    prompt: [
      describe(req.input),
      "",
      "위 그림 21장은 실제로 올라갈 카드다. 1~7장은 한국어, 8~14장은 영어, 15~21장은 일본어다. 캡션과 함께 최종 검수하라.",
      "기준: 글자가 잘리거나 겹치거나 깨지지(□) 않는지, 읽기 쉬운지, 그림이 내용과 어울리는지, 세 언어가 같은 내용인지, 공개해도 문제없는 내용인지.",
      ...LANGS.map((l) => `${LANG_LABEL[l]} 캡션: ${req.drafts[l].caption}\n해시태그: ${req.drafts[l].hashtags.join(" ")}`),
    ].join("\n"),
    schema: FINAL_SCHEMA,
    images,
    maxBudgetUsd: 0.5,
  });
  return { ok: true, stage: 6, final: run.output, log: log(6, "최종 검수", "judge", model, run, run.output.verdict) };
}

// ---------- 입구 ----------
export async function POST(request: Request) {
  const demoCode = process.env.DEMO_CODE;
  if (!demoCode || request.headers.get("x-demo-code") !== demoCode) {
    return Response.json({ ok: false, error: "데모 코드가 맞지 않습니다. 진행자에게 받은 코드를 다시 넣어 주세요." } satisfies StageResult, { status: 401 });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ ok: false, error: "서버에 API 키가 없어 실행할 수 없습니다." } satisfies StageResult, { status: 500 });
  }

  const req = (await request.json().catch(() => null)) as StageRequest | null;
  if (!req || ("input" in req && !validInput(req.input))) {
    return Response.json({ ok: false, error: `주제는 ${TOPIC_MAX}자 안으로 쓰고, 계정과 글 성격을 골라 주세요.` } satisfies StageResult, { status: 400 });
  }

  try {
    let result: StageResult;
    switch (req.stage) {
      case 1: result = req.part === "translate" ? await stage1Translate(req) : await stage1Write(req); break;
      case 2: result = await stage2(req); break;
      case 3: result = await stage3(req); break;
      case 4: result = await stage4(req); break;
      case 5: result = await stage5(req); break;
      case 6: result = await stage6(req); break;
      default: return Response.json({ ok: false, error: "없는 단계입니다." } satisfies StageResult, { status: 400 });
    }
    return Response.json(result);
  } catch (error) {
    console.error("stage error", req.stage, error);
    const message = error instanceof AgentError ? error.message : "단계를 실행하지 못했습니다.";
    return Response.json({ ok: false, error: `${message} 잠시 뒤 다시 실행해 주세요.` } satisfies StageResult, { status: 502 });
  }
}
