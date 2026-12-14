import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { hasDb, listRuns } from "@/app/lib/db";
import { ACCOUNTS, PURPOSES } from "@/app/lib/options";
import example from "@/data/example-run.json";

export const metadata = { title: "실행 기록 · 카드 공방" };

const STATUS_LABEL: Record<string, string> = {
  running: "진행 중",
  stopped: "멈춤",
  done: "승인 대기",
  approved: "승인됨",
};

function fmt(d: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

async function RunList() {
  await connection();
  if (!hasDb()) return <p className="text-haze">저장소가 연결되지 않아 기록이 없습니다.</p>;
  const runs = await listRuns(100);
  if (!runs.length) {
    return (
      <p className="text-haze">
        아직 저장된 실행이 없습니다. <Link href="/" className="text-gold hover:underline">처음 화면</Link>에서 주제를 넣고 실행하면 여기에 쌓입니다.
      </p>
    );
  }
  return (
    <ol className="divide-y divide-ridge overflow-hidden rounded-2xl border border-ridge">
      {runs.map((r) => (
        <li key={r.id}>
          <Link href={`/history/${r.id}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-5 py-4 transition-colors hover:bg-dusk/60">
            <span className="font-serif font-bold text-moon">{r.topic}</span>
            <span className="text-sm text-haze">
              {ACCOUNTS.find((a) => a.id === r.account)?.label ?? r.account} · {PURPOSES.find((p) => p.id === r.purpose)?.label ?? r.purpose}
            </span>
            <span className="ml-auto flex gap-4 text-sm tabular-nums text-haze">
              <span className={r.status === "stopped" ? "text-[#f0a3a3]" : r.status === "approved" ? "text-gold" : ""}>
                {STATUS_LABEL[r.status] ?? r.status}
              </span>
              <span>{r.seconds}초</span>
              <span>${r.cost_usd.toFixed(3)}</span>
              <span>{fmt(r.created_at)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export default function HistoryPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-6 py-12">
      <header className="space-y-2">
        <Link href="/" className="text-sm text-gold">← 처음으로</Link>
        <h1 className="font-serif text-3xl font-bold">실행 기록</h1>
        <p className="text-haze">실행할 때마다 단계별 결과·시간·비용이 저장됩니다. 최근 100건까지 보입니다.</p>
      </header>
      <Suspense fallback={<p className="text-haze">기록을 불러오는 중…</p>}>
        <RunList />
      </Suspense>
      <p className="text-sm text-haze">
        처음 손으로 만든 예시 실행:{" "}
        <Link href={`/runs/${example.id}`} className="text-gold hover:underline">{example.topic}</Link>
      </p>
    </main>
  );
}
