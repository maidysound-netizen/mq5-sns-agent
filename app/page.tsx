import Link from "next/link";
import run from "@/data/example-run.json";

const team = [
  { name: "PM", role: "단계 나누기·결과 묶기", model: "opus", tools: "읽기·쓰기·에이전트 호출" },
  { name: "card-designer", role: "디자인 설계서", model: "opus", tools: "읽기, 설계서 쓰기만" },
  { name: "card-builder", role: "HTML → PNG 카드", model: "sonnet", tools: "읽기·쓰기·고치기·렌더" },
  { name: "card-verifier", role: "교차 검증 PASS/FIX/REDO", model: "opus", tools: "읽기만" },
  { name: "judge / vicejudge", role: "공개 전 최종 검수", model: "opus", tools: "읽기만" },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-14 space-y-12">
      <header className="space-y-3">
        <p className="text-sm text-amber-700">Main Quest 5 · 에이전틱 워크플로</p>
        <h1 className="text-3xl font-bold">SNS 캐러셀 에이전트 팀</h1>
        <p className="text-neutral-600 leading-relaxed">
          주제 한 줄을 받아 인스타그램·스레드용 캐러셀 게시물(한·영·일 문안 + 1080×1350 카드 21장)을
          만듭니다. 역할을 나눈 에이전트가 설계 → 구현 → 검증을 돌고, 게시 전에는 반드시 사람이 승인합니다.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">에이전트 팀</h2>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b">
              <th className="py-2">이름</th><th>역할</th><th>model</th><th>권한</th>
            </tr>
          </thead>
          <tbody>
            {team.map((t) => (
              <tr key={t.name} className="border-b border-neutral-100">
                <td className="py-2 font-mono">{t.name}</td><td>{t.role}</td><td>{t.model}</td><td>{t.tools}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">예시 실행</h2>
        <Link
          href={`/runs/${run.id}`}
          className="block rounded-lg border p-4 hover:bg-neutral-50"
        >
          <div className="font-medium">{run.topic}</div>
          <div className="text-sm text-neutral-500">
            {run.account} · {run.steps.length}단계 · {run.status}
          </div>
        </Link>
      </section>

      <section className="space-y-2 text-sm text-neutral-500">
        <p>새 실행 만들기는 에이전트 루프를 붙인 뒤 열립니다. 공개 데모는 데모 코드가 있어야 실행할 수 있습니다.</p>
        <p>이 서비스는 게시하지 않습니다. 승인 버튼은 &quot;게시될 내용 미리보기&quot;까지만 만듭니다.</p>
      </section>
    </main>
  );
}
