import { query, type SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

// 에이전트 한 명을 한 번 부른다. 도구 없이(tools: []) 판단만 하고, 결과는 JSON 스키마로 받는다.
// 파일 쓰기·게시 같은 실제 행동은 에이전트가 아니라 서버 코드(도구)가 한다.

export type AgentModel = "claude-opus-5-5" | "claude-sonnet-5-5";

export type AgentRun<T> = {
  output: T;
  seconds: number;
  tokens: number;
  costUsd: number;
};

// 실행 환경에 남은 다른 Claude 설정(중계 주소·로그인 정보)을 넘기지 않고, 이 앱의 API 키만 쓰게 한다.
function agentEnv(name: string) {
  const env: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (k.startsWith("CLAUDE") || (k.startsWith("ANTHROPIC_") && k !== "ANTHROPIC_API_KEY")) continue;
    env[k] = v;
  }
  return { ...env, HOME: "/tmp", CLAUDE_AGENT_SDK_CLIENT_APP: `mq5-sns-agent/${name}` };
}

export class AgentError extends Error {}

export async function runAgent<T>(opts: {
  name: string;
  model: AgentModel;
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  images?: { mediaType: "image/png"; base64: string }[];
  maxBudgetUsd?: number;
}): Promise<AgentRun<T>> {
  const started = Date.now();

  // 그림을 함께 보내야 할 때는 메시지 형태로 넘긴다.
  const prompt: string | AsyncIterable<SDKUserMessage> = opts.images?.length
    ? (async function* () {
        yield {
          type: "user",
          parent_tool_use_id: null,
          message: {
            role: "user",
            content: [
              ...opts.images!.map((img) => ({
                type: "image" as const,
                source: { type: "base64" as const, media_type: img.mediaType, data: img.base64 },
              })),
              { type: "text" as const, text: opts.prompt },
            ],
          },
        };
      })()
    : opts.prompt;

  for await (const message of query({
    prompt,
    options: {
      model: opts.model,
      systemPrompt: opts.system,
      maxTurns: 3,
      maxBudgetUsd: opts.maxBudgetUsd ?? 0.3,
      tools: [],
      settingSources: [],
      persistSession: false,
      cwd: "/tmp",
      outputFormat: { type: "json_schema", schema: opts.schema },
      env: agentEnv(opts.name),
    },
  })) {
    if (message.type !== "result") continue;
    const output = message.subtype === "success" ? (message.structured_output as T | undefined) : undefined;
    if (message.is_error || output === undefined) {
      console.error(`${opts.name} failed`, {
        subtype: message.subtype,
        detail: "errors" in message ? message.errors : message.result?.slice(0, 300),
      });
      throw new AgentError(`${opts.name} 에이전트가 결과를 내지 못했습니다.`);
    }
    const u = message.usage;
    return {
      output,
      seconds: Math.round((Date.now() - started) / 100) / 10,
      tokens:
        (u.input_tokens ?? 0) +
        (u.output_tokens ?? 0) +
        (u.cache_read_input_tokens ?? 0) +
        (u.cache_creation_input_tokens ?? 0),
      costUsd: message.total_cost_usd,
    };
  }
  throw new AgentError(`${opts.name} 에이전트가 결과 없이 끝났습니다.`);
}
