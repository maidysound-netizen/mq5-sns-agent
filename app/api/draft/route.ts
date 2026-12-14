import { query } from "@anthropic-ai/claude-agent-sdk";
import { ACCOUNTS, PURPOSES, TOPIC_MAX, type Draft, type DraftResponse } from "@/app/lib/options";

// 1단계(문안)만 돈다: 주제 → 한국어 카드 7장 문구 + 캡션 + 해시태그.
export const maxDuration = 300;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["cards", "caption", "hashtags"],
  properties: {
    cards: {
      type: "array",
      minItems: 7,
      maxItems: 7,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "body"],
        properties: {
          title: { type: "string", description: "카드 큰 글씨. 2줄 이하, 한 줄 14자 안팎. 줄바꿈은 \\n" },
          body: { type: "string", description: "작은 글씨 한 문장. 30자 이하" },
        },
      },
    },
    caption: { type: "string", description: "인스타그램 캡션. 3~5문장" },
    hashtags: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 8 },
  },
} as const;

// 실행 환경에 남은 다른 Claude 설정(중계 주소·로그인 정보)을 넘기지 않고, 이 앱의 API 키만 쓰게 한다.
function agentEnv() {
  const env: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (k.startsWith("CLAUDE") || (k.startsWith("ANTHROPIC_") && k !== "ANTHROPIC_API_KEY")) continue;
    env[k] = v;
  }
  return { ...env, HOME: "/tmp", CLAUDE_AGENT_SDK_CLIENT_APP: "mq5-sns-agent/draft" };
}

function reply(body: DraftResponse, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  const demoCode = process.env.DEMO_CODE;
  if (!demoCode || request.headers.get("x-demo-code") !== demoCode) {
    return reply({ ok: false, error: "데모 코드가 맞지 않습니다. 진행자에게 받은 코드를 다시 넣어 주세요." }, 401);
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return reply({ ok: false, error: "서버에 API 키가 없어 실행할 수 없습니다." }, 500);
  }

  const input = (await request.json().catch(() => null)) as
    | { topic?: unknown; account?: unknown; purpose?: unknown }
    | null;
  const topic = typeof input?.topic === "string" ? input.topic.trim() : "";
  const account = ACCOUNTS.find((a) => a.id === input?.account);
  const purpose = PURPOSES.find((p) => p.id === input?.purpose);
  if (!topic || topic.length > TOPIC_MAX || !account || !purpose) {
    return reply({ ok: false, error: `주제는 ${TOPIC_MAX}자 안으로 쓰고, 계정과 글 성격을 골라 주세요.` }, 400);
  }

  const prompt = [
    `주제: ${topic}`,
    `계정: ${account.handle} (${account.voice})`,
    `글 성격: ${purpose.rule}`,
    "",
    "인스타그램 캐러셀 카드 7장의 한국어 문구를 써라.",
    "1장은 표지(주제를 끌어당기는 한 마디), 2~6장은 핵심 내용 5가지(제목 앞에 ①~⑤), 7장은 마무리(저장·실천 권유).",
    "사실이 아닌 1인칭 경험담, 확인되지 않은 수치, 의학적 단정은 쓰지 않는다.",
  ].join("\n");

  const started = Date.now();
  try {
    for await (const message of query({
      prompt,
      options: {
        model: "claude-opus-5-5",
        maxTurns: 3,
        maxBudgetUsd: 0.3,
        tools: [],
        settingSources: [],
        persistSession: false,
        cwd: "/tmp",
        outputFormat: { type: "json_schema", schema: SCHEMA },
        env: agentEnv(),
      },
    })) {
      if (message.type !== "result") continue;
      const draft = message.subtype === "success" ? (message.structured_output as Draft | undefined) : undefined;
      if (message.is_error || !draft?.cards?.length) {
        console.error("draft failed", {
          subtype: message.subtype,
          isError: message.is_error,
          detail: "errors" in message ? message.errors : message.result?.slice(0, 300),
        });
        return reply({ ok: false, error: "문안을 만들지 못했습니다. 잠시 뒤 다시 실행해 주세요." }, 502);
      }
      const u = message.usage;
      return reply({
        ok: true,
        draft,
        seconds: Math.round((Date.now() - started) / 100) / 10,
        costUsd: message.total_cost_usd,
        tokens: (u.input_tokens ?? 0) + (u.output_tokens ?? 0),
      });
    }
    return reply({ ok: false, error: "에이전트가 결과 없이 끝났습니다." }, 502);
  } catch {
    return reply({ ok: false, error: "에이전트를 실행하지 못했습니다. 잠시 뒤 다시 실행해 주세요." }, 500);
  }
}
