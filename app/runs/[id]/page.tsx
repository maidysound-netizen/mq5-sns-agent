import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import run from "@/data/example-run.json";

export function generateStaticParams() {
  return [{ id: run.id }];
}

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id !== run.id) notFound();

  const totalSeconds = run.steps.reduce((sum, s) => sum + s.seconds, 0);

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 space-y-12">
      <header className="space-y-2">
        <Link href="/" className="text-sm text-gold">← 처음으로</Link>
        <h1 className="font-serif text-3xl font-bold">{run.topic}</h1>
        <p className="text-haze">
          {run.account} · {run.purpose} · <span className="font-medium">{run.status}</span>
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-bold">실행 로그</h2>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-ridge text-haze">
              <th className="py-2">단계</th><th>에이전트</th><th>model</th><th className="text-right">시간</th><th className="text-right">토큰</th><th className="pl-4">결과</th>
            </tr>
          </thead>
          <tbody>
            {run.steps.map((s, i) => (
              <tr key={i} className="border-b border-ridge/60">
                <td className="py-2">{s.phase}. {s.name}</td>
                <td className="font-mono">{s.agent}</td>
                <td>{s.model}</td>
                <td className="text-right tabular-nums">{s.seconds}초</td>
                <td className="text-right tabular-nums">{s.tokens ? s.tokens.toLocaleString() : "—"}</td>
                <td className="pl-4">{s.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-haze">에이전트 작업 시간 합 {Math.round(totalSeconds / 60)}분. {run.note}</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-bold">사람 개입 지점</h2>
        <ul className="list-disc pl-5 text-sm space-y-1">
          {run.humanCheckpoints.map((h) => <li key={h}>{h}</li>)}
        </ul>
      </section>

      {run.languages.map((lang) => (
        <section key={lang} className="space-y-3">
          <h2 className="font-serif text-xl font-bold">카드 · {lang.toUpperCase()}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {Array.from({ length: run.cardsPerLanguage }, (_, i) => (
              <a key={i} href={`/examples/winter-sleep/${lang}/s${i + 1}.jpg`} target="_blank">
                <Image
                  src={`/examples/winter-sleep/${lang}/s${i + 1}.jpg`}
                  alt={`${lang} ${i + 1}장`}
                  width={1080}
                  height={1350}
                  className="rounded border"
                />
              </a>
            ))}
          </div>
        </section>
      ))}

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-bold">실패 사례</h2>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-ridge text-haze"><th className="py-2">원인 단계</th><th>무엇이</th><th>개선</th></tr>
          </thead>
          <tbody>
            {run.failures.map((f, i) => (
              <tr key={i} className="border-b border-ridge/60">
                <td className="py-2">{f.stage}</td><td>{f.what}</td><td>{f.fix}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border border-dashed p-4 text-sm text-haze">
        승인 · 게시 미리보기는 이 실행에서 하지 않았습니다. 배포판은 게시하지 않고 미리보기까지만 만듭니다.
      </section>
    </main>
  );
}
