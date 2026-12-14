import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { getRun, hasDb } from "@/app/lib/db";
import { ACCOUNTS, PURPOSES } from "@/app/lib/options";
import {
  LANGS,
  LANG_LABEL,
  STAGES,
  cardImageOf,
  encodeCard,
  type Build,
  type Design,
  type Drafts,
  type Final,
  type Review,
  type StepLog,
  type Verify,
} from "@/app/lib/pipeline";

const STATUS_LABEL: Record<string, string> = {
  running: "진행 중 (또는 중간에 창을 닫음)",
  stopped: "멈춤",
  done: "승인 대기 (게시 안 함)",
  approved: "승인됨 (게시는 사람이 따로)",
};

type Saved = {
  logs?: StepLog[];
  drafts?: Partial<Drafts>;
  review?: Review;
  design?: Design;
  build?: Build;
  verify?: Verify;
  final?: Final;
  stopped?: string;
};

async function RunDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!hasDb() || !/^[a-z0-9]{6,40}$/.test(id)) notFound();
  const row = await getRun(id);
  if (!row) notFound();
  const d = (row.data ?? {}) as Saved;
  const logs = d.logs ?? [];

  return (
    <>
      <header className="space-y-2">
        <Link href="/history" className="text-sm text-gold">← 실행 기록</Link>
        <h1 className="font-serif text-3xl font-bold">{row.topic}</h1>
        <p className="text-haze">
          {ACCOUNTS.find((a) => a.id === row.account)?.label ?? row.account} ·{" "}
          {PURPOSES.find((p) => p.id === row.purpose)?.label ?? row.purpose} ·{" "}
          <span className="font-medium text-moon">{STATUS_LABEL[row.status] ?? row.status}</span>
        </p>
        <p className="text-sm text-haze tabular-nums">
          {new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" }).format(new Date(row.created_at))}
          {" · "}
          {row.seconds}초 · 비용 ${row.cost_usd.toFixed(3)} · 에이전트 호출 {logs.length}번
        </p>
      </header>

      {d.stopped ? (
        <p role="alert" className="rounded-2xl border border-[#f0a3a3]/40 bg-[#3a1f2e]/60 p-5 text-[#f6c9c9]">{d.stopped}</p>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-bold">실행 로그</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ridge text-left text-haze">
                <th className="py-2 pr-4 font-normal">단계</th>
                <th className="pr-4 font-normal">에이전트</th>
                <th className="pr-4 font-normal">model</th>
                <th className="pr-4 text-right font-normal">시간</th>
                <th className="pr-4 text-right font-normal">토큰</th>
                <th className="pr-4 text-right font-normal">비용</th>
                <th className="font-normal">결과</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l, i) => (
                <tr key={i} className="border-b border-ridge/60">
                  <td className="py-2 pr-4">{l.stage}. {l.label}</td>
                  <td className="pr-4">{l.agent}</td>
                  <td className="pr-4">{l.model}</td>
                  <td className="pr-4 text-right tabular-nums">{l.seconds}초</td>
                  <td className="pr-4 text-right tabular-nums">{l.tokens.toLocaleString()}</td>
                  <td className="pr-4 text-right tabular-nums">${l.costUsd.toFixed(3)}</td>
                  <td>{l.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-haze">단계 이름: {STAGES.map((s) => `${s.n} ${s.name}`).join(" · ")}</p>
      </section>

      {[d.review, d.verify, d.final].some(Boolean) ? (
        <section className="grid gap-4 md:grid-cols-3">
          {d.review ? (
            <div className="rounded-2xl border border-ridge p-5">
              <h2 className="mb-2 text-sm text-haze">문안 검수 ({d.review.verdict})</h2>
              <p className="text-sm leading-relaxed">{d.review.summary}</p>
            </div>
          ) : null}
          {d.verify ? (
            <div className="rounded-2xl border border-ridge p-5">
              <h2 className="mb-2 text-sm text-haze">교차 검증 ({d.verify.verdict})</h2>
              <p className="text-sm leading-relaxed">{d.verify.summary}</p>
            </div>
          ) : null}
          {d.final ? (
            <div className="rounded-2xl border border-ridge p-5">
              <h2 className="mb-2 text-sm text-haze">최종 검수 ({d.final.verdict})</h2>
              <p className="text-sm leading-relaxed">{d.final.summary}</p>
              {d.final.notes.length ? (
                <ul className="mt-2 space-y-1 text-xs text-haze">
                  {d.final.notes.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {LANGS.map((lang) => {
        const draft = d.drafts?.[lang];
        const set = d.build?.sets?.[lang];
        if (!draft && !set) return null;
        return (
          <section key={lang} className="space-y-4">
            <h2 className="font-serif text-xl font-bold">{LANG_LABEL[lang]}</h2>
            {set ? (
              <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {set.cards.map((c, i) => {
                  const q = encodeCard(cardImageOf(d.build!, lang, i));
                  return (
                    <li key={i}>
                      <a href={`/api/card?d=${q}`} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/card?d=${q}&w=540`}
                          alt={`${i + 1}번째 카드: ${c.title.replace(/\n/g, " ")}`}
                          width={540}
                          height={675}
                          loading="lazy"
                          className="aspect-[4/5] w-full rounded-xl bg-dusk"
                        />
                      </a>
                    </li>
                  );
                })}
              </ol>
            ) : draft ? (
              <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {draft.cards.map((c, i) => (
                  <li key={i} className="rounded-2xl border border-ridge bg-dusk/40 p-4">
                    <p className="text-xs text-haze">{i + 1}장</p>
                    <p className="mt-1 whitespace-pre-line font-serif font-bold">{c.title}</p>
                    <p className="mt-2 text-sm text-haze">{c.body}</p>
                  </li>
                ))}
              </ol>
            ) : null}
            {draft ? (
              <div className="rounded-2xl border border-ridge bg-dusk/40 p-5">
                <p className="max-w-3xl whitespace-pre-line leading-relaxed">{draft.caption}</p>
                <p className="mt-3 text-sm text-gold">{draft.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}</p>
              </div>
            ) : null}
          </section>
        );
      })}
    </>
  );
}

export default function HistoryRunPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-6 py-12">
      <Suspense fallback={<p className="text-haze">기록을 불러오는 중…</p>}>
        <RunDetail params={params} />
      </Suspense>
    </main>
  );
}
