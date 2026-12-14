import { hasDb, updateRun, type RunStatus } from "@/app/lib/db";

const STATUSES: RunStatus[] = ["running", "stopped", "done", "approved"];

// 단계가 끝날 때마다 화면이 지금까지의 결과를 통째로 저장한다.
export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!process.env.DEMO_CODE || request.headers.get("x-demo-code") !== process.env.DEMO_CODE) {
    return Response.json({ ok: false }, { status: 401 });
  }
  if (!hasDb()) return Response.json({ ok: false }, { status: 404 });
  const { id } = await ctx.params;
  const text = await request.text();
  if (text.length > 400_000) return Response.json({ ok: false }, { status: 413 });
  const body = JSON.parse(text || "null") as { status?: RunStatus; costUsd?: number; seconds?: number; data?: unknown } | null;
  if (!body || !STATUSES.includes(body.status!) || typeof body.data !== "object") {
    return Response.json({ ok: false }, { status: 400 });
  }
  try {
    const found = await updateRun(id, {
      status: body.status!,
      costUsd: Number(body.costUsd) || 0,
      seconds: Number(body.seconds) || 0,
      data: body.data,
    });
    return Response.json({ ok: found }, { status: found ? 200 : 404 });
  } catch (error) {
    console.error("run update failed", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
