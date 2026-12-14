import { ACCOUNTS, PURPOSES, TOPIC_MAX } from "@/app/lib/options";
import { countToday, createRun, hasDb } from "@/app/lib/db";

// 실행을 시작할 때 기록 한 줄을 만든다. 하루 실행 횟수 제한도 여기서 센다.
export async function POST(request: Request) {
  if (!process.env.DEMO_CODE || request.headers.get("x-demo-code") !== process.env.DEMO_CODE) {
    return Response.json({ ok: false, error: "데모 코드가 맞지 않습니다. 진행자에게 받은 코드를 다시 넣어 주세요." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { topic?: string; account?: string; purpose?: string } | null;
  const topic = body?.topic?.trim() ?? "";
  if (!topic || topic.length > TOPIC_MAX || !ACCOUNTS.some((a) => a.id === body?.account) || !PURPOSES.some((p) => p.id === body?.purpose)) {
    return Response.json({ ok: false, error: `주제는 ${TOPIC_MAX}자 안으로 쓰고, 계정과 글 성격을 골라 주세요.` }, { status: 400 });
  }
  // 저장소가 없으면 기록 없이 실행만 한다.
  if (!hasDb()) return Response.json({ ok: true, id: null });

  try {
    const limit = Number(process.env.DAILY_RUN_LIMIT) || 20;
    if ((await countToday()) >= limit) {
      return Response.json({ ok: false, error: `오늘 실행 횟수(${limit}번)를 다 썼습니다. 내일 다시 실행해 주세요.` }, { status: 429 });
    }
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    await createRun({ id, topic, account: body!.account!, purpose: body!.purpose! });
    return Response.json({ ok: true, id });
  } catch (error) {
    console.error("run create failed", error);
    return Response.json({ ok: false, error: "실행 기록을 만들지 못했습니다. 잠시 뒤 다시 실행해 주세요." }, { status: 500 });
  }
}
