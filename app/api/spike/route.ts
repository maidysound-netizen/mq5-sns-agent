// 시험용(spike): Claude Agent SDK가 Vercel 서버리스 함수 안에서 도는지 확인한다.
// 도구 없이 한 번만 묻고, 걸린 시간과 비용을 돌려준다. 데모 코드가 맞을 때만 실행한다.
import { query } from "@anthropic-ai/claude-agent-sdk";

export const maxDuration = 300;

export async function POST(request: Request) {
  const demoCode = process.env.DEMO_CODE;
  if (!demoCode || request.headers.get("x-demo-code") !== demoCode) {
    return Response.json({ ok: false, error: "demo code required" }, { status: 401 });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ ok: false, error: "ANTHROPIC_API_KEY not set" }, { status: 500 });
  }

  const started = Date.now();
  const stderr: string[] = [];
  try {
    for await (const message of query({
      prompt: "겨울 밤 잠 잘 오는 루틴을 한 문장으로 말해 줘.",
      options: {
        model: "claude-opus-5-5",
        maxTurns: 1,
        maxBudgetUsd: 0.2,
        tools: [],
        settingSources: [],
        persistSession: false,
        cwd: "/tmp",
        // 서버리스에서는 /tmp만 쓸 수 있으므로 CLI 설정 폴더를 /tmp로 둔다.
        env: { ...process.env, HOME: "/tmp", CLAUDE_AGENT_SDK_CLIENT_APP: "mq5-sns-agent/spike" },
        stderr: (line) => stderr.push(line),
      },
    })) {
      if (message.type === "result") {
        return Response.json({
          ok: message.subtype === "success" && !message.is_error,
          subtype: message.subtype,
          isError: message.is_error,
          text: message.subtype === "success" ? message.result : null,
          totalMs: Date.now() - started,
          apiMs: message.duration_api_ms,
          costUsd: message.total_cost_usd,
          platform: `${process.platform}-${process.arch}`,
        });
      }
    }
    return Response.json({ ok: false, error: "no result message" }, { status: 500 });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        totalMs: Date.now() - started,
        stderrTail: stderr.slice(-10),
        platform: `${process.platform}-${process.arch}`,
      },
      { status: 500 },
    );
  }
}
