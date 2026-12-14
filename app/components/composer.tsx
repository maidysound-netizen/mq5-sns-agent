"use client";

import { useEffect, useRef, useState } from "react";
import { ACCOUNTS, PURPOSES, TOPIC_MAX, type AccountId, type PurposeId } from "@/app/lib/options";
import {
  LANGS,
  LANG_LABEL,
  STAGES,
  cardImageOf,
  encodeCard,
  type Build,
  type Design,
  type Drafts,
  type Lang,
  type Final,
  type Review,
  type RunInput,
  type StageRequest,
  type StageResult,
  type StepLog,
  type Verify,
} from "@/app/lib/pipeline";

type Status = "wait" | "run" | "done" | "retry" | "stop";
type Ok = Extract<StageResult, { ok: true }>;

type Run = {
  id?: string | null;
  input: RunInput;
  status: Record<number, Status>;
  active: number | null;
  startedAt: number;
  endedAt?: number;
  logs: StepLog[];
  drafts?: Partial<Drafts>;
  review?: Review;
  design?: Design;
  build?: Build;
  verify?: Verify;
  final?: Final;
  approved?: boolean;
  stopped?: string;
  finished?: boolean;
};

const freshStatus = (): Record<number, Status> => Object.fromEntries(STAGES.map((s) => [s.n, "wait"]));

const cardUrl = (build: Build, lang: Lang, i: number, w: 540 | 1080 = 540) =>
  `/api/card?d=${encodeCard(cardImageOf(build, lang, i))}${w === 540 ? "&w=540" : ""}`;

export function Composer() {
  const [topic, setTopic] = useState("");
  const [account, setAccount] = useState<AccountId>(ACCOUNTS[0].id);
  const [purpose, setPurpose] = useState<PurposeId>("info");
  const [code, setCode] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [lang, setLang] = useState<Lang>("ko");
  const [now, setNow] = useState(0);
  const resultRef = useRef<HTMLElement>(null);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());

  // 실행 기록 저장. 요청이 순서대로 가도록 줄을 세워 보낸다(늦게 출발한 옛 상태가 새 상태를 덮지 않게).
  function save(r: Run) {
    if (!r.id) return;
    const status = r.approved ? "approved" : r.stopped ? "stopped" : r.finished ? "done" : "running";
    const body = JSON.stringify({
      status,
      costUsd: r.logs.reduce((a, l) => a + l.costUsd, 0),
      seconds: ((r.endedAt ?? Date.now()) - r.startedAt) / 1000,
      data: r,
    });
    const headers = { "content-type": "application/json", "x-demo-code": code.trim() };
    saveQueue.current = saveQueue.current.then(() =>
      fetch(`/api/runs/${r.id}`, { method: "PUT", headers, body }).catch(() => undefined),
    );
  }

  const label = ACCOUNTS.find((a) => a.id === account)!.label;
  const busy = !!run && !run.finished && !run.stopped;

  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [busy]);

  async function call(req: StageRequest): Promise<Ok> {
    const res = await fetch("/api/stage", {
      method: "POST",
      headers: { "content-type": "application/json", "x-demo-code": code.trim() },
      body: JSON.stringify(req),
    });
    const data = (await res.json().catch(() => ({ ok: false, error: "서버 응답을 읽지 못했습니다." }))) as StageResult;
    if (!data.ok) throw new Error(data.error);
    return data;
  }

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!topic.trim() || !code.trim() || busy) return;
    const input: RunInput = { topic: topic.trim(), account, purpose };
    let state: Run = { input, status: { ...freshStatus(), 0: "run" }, active: 0, startedAt: Date.now(), logs: [] };
    const update = (patch: Partial<Run>) => {
      state = { ...state, ...patch, status: { ...state.status, ...(patch.status ?? {}) } };
      if (state.finished || state.stopped) state.endedAt ??= Date.now();
      setRun(state);
      save(state);
    };
    const step = async <T extends Ok>(n: number, req: StageRequest) => {
      update({ active: n, status: { [n]: "run" } });
      const r = (await call(req)) as T;
      update({ logs: [...state.logs, r.log] });
      return r;
    };
    type S<N> = Extract<Ok, { stage: N }>;
    setNow(Date.now());
    setLang("ko");
    setRun(state);
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    // 0: 접수. 실행 기록을 만들고 하루 실행 횟수를 확인한다.
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "content-type": "application/json", "x-demo-code": code.trim() },
        body: JSON.stringify(input),
      });
      const j = (await res.json()) as { ok: boolean; id?: string | null; error?: string };
      if (!j.ok) {
        update({ status: { 0: "stop" }, active: null, stopped: j.error ?? "실행을 시작하지 못했습니다." });
        return;
      }
      update({ id: j.id ?? null, status: { 0: "done" } });
    } catch {
      update({ status: { 0: "stop" }, active: null, stopped: "서버에 연결하지 못했습니다. 잠시 뒤 다시 실행해 주세요." });
      return;
    }

    try {
      // 1 → 2: 한국어 문안, 영어·일본어 번역, 검수. FIX면 한 번 고치고 다시 검수.
      const w = await step<S<1>>(1, { stage: 1, part: "write", input });
      let ko = w.drafts.ko!;
      update({ drafts: { ko } });
      const t = await step<S<1>>(1, { stage: 1, part: "translate", input, draft: ko });
      let tr = { en: t.drafts.en!, ja: t.drafts.ja! };
      update({ drafts: { ko, ...tr }, status: { 1: "done" } });
      let { review } = await step<S<2>>(2, { stage: 2, input, drafts: { ko, ...tr } });
      update({ review });
      if (review.verdict === "FIX") {
        update({ status: { 2: "retry" } });
        if (review.issues.some((x) => x.lang === "ko")) {
          ko = (await step<S<1>>(1, { stage: 1, part: "write", input, previous: ko, review })).drafts.ko!;
          update({ drafts: { ko, ...tr } });
        }
        const t2 = await step<S<1>>(1, { stage: 1, part: "translate", input, draft: ko, previous: tr, review });
        tr = { en: t2.drafts.en!, ja: t2.drafts.ja! };
        update({ drafts: { ko, ...tr }, status: { 1: "done" } });
        ({ review } = await step<S<2>>(2, { stage: 2, input, drafts: { ko, ...tr } }));
        update({ review });
        if (review.verdict === "FIX") {
          update({ status: { 2: "stop" }, active: null, stopped: "문안 검수에서 두 번 연속 고칠 곳이 나왔습니다. 사람이 문안을 확인해야 합니다." });
          return;
        }
      }
      update({ status: { 2: "done" } });
      const drafts: Drafts = { ko, ...tr };

      // 3 → 4 → 5: 설계, 구현, 교차 검증. 통과 못 하면 구현을 한 번 다시.
      const { design } = await step<S<3>>(3, { stage: 3, input, draft: ko });
      update({ design, status: { 3: "done" } });
      let { build } = await step<S<4>>(4, { stage: 4, drafts, design });
      update({ build, status: { 4: "done" } });
      let { verify } = await step<S<5>>(5, { stage: 5, drafts, design, build });
      update({ verify });
      if (verify.verdict !== "PASS") {
        update({ status: { 5: "retry" } });
        ({ build } = await step<S<4>>(4, { stage: 4, drafts, design, verify }));
        update({ build, status: { 4: "done" } });
        ({ verify } = await step<S<5>>(5, { stage: 5, drafts, design, build }));
        update({ verify });
        if (verify.verdict !== "PASS") {
          update({ status: { 5: "stop" }, active: null, stopped: "교차 검증을 두 번 통과하지 못했습니다. 사람이 카드를 확인해야 합니다." });
          return;
        }
      }
      update({ status: { 5: "done" } });

      // 6: 그림까지 보고 최종 검수. 7: 사람 승인.
      const { final } = await step<S<6>>(6, { stage: 6, input, drafts, build });
      update({ final, status: { 6: "done", 7: "run" }, active: 7, finished: true });
    } catch (error) {
      const n = state.active ?? 0;
      update({
        status: { [n]: "stop" },
        active: null,
        stopped: error instanceof Error ? error.message : "실행 중 문제가 생겼습니다.",
      });
    }
  }

  function approve() {
    if (!run) return;
    const next: Run = { ...run, approved: true, status: { ...run.status, 7: "done" }, active: null };
    setRun(next);
    save(next);
  }

  const totals = run?.logs.reduce(
    (a, l) => ({ t: a.t + l.tokens, c: a.c + l.costUsd }),
    { t: 0, c: 0 },
  );
  const elapsed = run ? Math.max(0, Math.floor(((run.endedAt ?? now) - run.startedAt) / 1000)) : 0;

  return (
    <>
      <form onSubmit={start} className="grid gap-10 lg:grid-cols-12 lg:gap-x-12">
        <div className="space-y-5 lg:col-span-5 lg:row-start-1 lg:self-end">
          <h1 className="font-serif text-4xl font-extrabold leading-tight sm:text-5xl">
            주제 한 줄로
            <br />
            카드 일곱 장
          </h1>
          <p className="max-w-md leading-relaxed text-haze">
            카드에 주제를 적고 실행하면, 역할을 나눈 에이전트들이 문안 → 번역 → 검수 → 디자인 → 카드 그림 → 검증까지
            이어서 만듭니다. 한국어·영어·일본어 세 벌이 나옵니다. 게시는 하지 않습니다.
          </p>
        </div>

        <div className="lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div className="relative mx-auto max-w-md">
            <span
              className={`moon-glow pointer-events-none absolute -inset-10 rounded-full bg-gold/10 blur-3xl ${busy ? "" : "opacity-60"}`}
              aria-hidden
            />
            <div className="card relative flex flex-col rounded-[28px] p-7 ring-1 ring-transparent transition focus-within:ring-gold/50">
              <div className="flex items-center justify-between text-xs text-moon/80">
                <span>{label}</span>
                <span className="rounded-full border border-gold/60 px-3 py-1">
                  {PURPOSES.find((p) => p.id === purpose)!.label}
                </span>
              </div>
              <label className="flex flex-1 flex-col items-center justify-center text-center">
                <span className="sr-only">주제</span>
                <textarea
                  value={topic}
                  onChange={(e) => setTopic(e.target.value.slice(0, TOPIC_MAX))}
                  rows={3}
                  disabled={busy}
                  placeholder={"예) 겨울 밤,\n잠이 안 올 때"}
                  className={`w-full resize-none overflow-hidden bg-transparent text-center font-serif font-bold leading-snug text-moon outline-none placeholder:text-moon/25 focus-visible:outline-none ${
                    topic.length > 16 ? "text-2xl" : topic.length > 9 ? "text-[1.7rem] sm:text-3xl" : "text-3xl sm:text-4xl"
                  }`}
                />
                <span className="my-5 h-px w-10 bg-gold/60" aria-hidden />
                <span className="text-sm text-moon/60">
                  {topic.length}/{TOPIC_MAX}자 · 표지 카드에 들어갈 주제
                </span>
              </label>
              <div className="flex gap-1.5" aria-hidden>
                <span className="h-1.5 w-5 rounded-full bg-gold" />
                {Array.from({ length: 6 }, (_, i) => (
                  <span key={i} className="h-1.5 w-1.5 rounded-full bg-moon/30" />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-8 lg:col-span-5 lg:row-start-2">
          <fieldset>
            <legend className="mb-3 text-sm text-haze">올릴 계정</legend>
            <div className="flex flex-wrap gap-2">
              {ACCOUNTS.map((a) => (
                <label key={a.id} className="cursor-pointer">
                  <input
                    type="radio"
                    name="account"
                    value={a.id}
                    checked={account === a.id}
                    onChange={() => setAccount(a.id)}
                    className="peer sr-only"
                  />
                  <span className="block rounded-full border border-ridge px-4 py-2 text-sm text-haze transition-colors peer-checked:border-gold peer-checked:text-moon peer-focus-visible:outline-2 peer-focus-visible:outline-gold">
                    {a.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-sm text-haze">글 성격</legend>
            <div className="inline-flex rounded-full border border-ridge p-1">
              {PURPOSES.map((p) => (
                <label key={p.id} className="cursor-pointer">
                  <input
                    type="radio"
                    name="purpose"
                    value={p.id}
                    checked={purpose === p.id}
                    onChange={() => setPurpose(p.id)}
                    className="peer sr-only"
                  />
                  <span className="block rounded-full px-5 py-1.5 text-sm text-haze transition-colors peer-checked:bg-gold peer-checked:text-night peer-focus-visible:outline-2 peer-focus-visible:outline-gold">
                    {p.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 text-sm text-haze">
              데모 코드
              <input
                type="password"
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="진행자에게 받은 코드"
                className="mt-2 block w-full rounded-xl border border-ridge bg-dusk/60 px-4 py-3 text-moon placeholder:text-haze/50 focus:border-gold focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={busy || !topic.trim() || !code.trim()}
              className="rounded-xl bg-gold px-6 py-3 font-semibold text-night transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? "만드는 중…" : "카드 만들기"}
            </button>
          </div>
          <p className="text-sm text-haze">한 번 실행에 2분쯤 걸립니다.</p>
        </div>
      </form>

      <section ref={resultRef} className="scroll-mt-8 space-y-8" aria-labelledby="flow-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="flow-title" className="font-serif text-2xl font-bold">
            {run ? run.input.topic : "한 번 실행하면 거치는 여덟 단계"}
          </h2>
          {run && totals ? (
            <p className="text-sm text-haze">
              {elapsed}초 · 토큰 {totals.t.toLocaleString()}개 · 비용 ${totals.c.toFixed(3)}
              {run.id ? (
                <>
                  {" · "}
                  <a href={`/history/${run.id}`} className="text-gold underline-offset-4 hover:underline">
                    실행 기록
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
        </div>

        <ol className="grid gap-px overflow-hidden rounded-2xl bg-ridge sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
          {STAGES.map((s) => {
            const st = run?.status[s.n] ?? "wait";
            const lastLog = run?.logs.filter((l) => l.stage === s.n).at(-1);
            return (
              <li
                key={s.n}
                className={`relative p-5 transition-colors ${
                  st === "run" ? "bg-dusk" : st === "stop" ? "bg-[#3a1f2e]" : "bg-night"
                }`}
              >
                <div className="flex items-baseline gap-3">
                  <span className={`font-serif text-2xl font-bold tabular-nums ${st === "done" ? "text-gold" : "text-gold/50"}`}>
                    {s.n}
                  </span>
                  <span className="font-semibold">{s.name}</span>
                  <span className="ml-auto text-xs">
                    {st === "run" && <span className="moon-glow text-gold">진행 중</span>}
                    {st === "done" && <span className="text-gold">완료</span>}
                    {st === "retry" && <span className="text-[#e8a7a0]">다시 하는 중</span>}
                    {st === "stop" && <span className="text-[#f0a3a3]">멈춤</span>}
                  </span>
                </div>
                <p className="mt-2 text-sm text-haze">{lastLog ? lastLog.result : s.what}</p>
                <p className="mt-3 text-xs text-haze/70">
                  {s.agent}
                  {s.model !== "—" ? ` · ${s.model}` : ""}
                  {lastLog ? ` · ${lastLog.seconds}초` : ""}
                </p>
              </li>
            );
          })}
        </ol>

        {run?.stopped ? (
          <p role="alert" className="rounded-2xl border border-[#f0a3a3]/40 bg-[#3a1f2e]/60 p-5 text-[#f6c9c9]">
            {run.stopped}
          </p>
        ) : null}

        {run?.review && run.review.issues.length > 0 ? (
          <div className="rounded-2xl border border-ridge bg-dusk/40 p-6">
            <h3 className="mb-2 text-sm text-haze">문안 검수 의견 ({run.review.verdict})</h3>
            <p className="mb-3">{run.review.summary}</p>
            <ul className="space-y-1 text-sm text-haze">
              {run.review.issues.map((x, i) => (
                <li key={i}>
                  {LANG_LABEL[x.lang]} {x.card ? `${x.card}장` : "캡션"} · {x.problem} → {x.fix}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {run?.drafts?.en ? (
          <div role="tablist" aria-label="언어" className="inline-flex rounded-full border border-ridge p-1">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={lang === l}
                onClick={() => setLang(l)}
                className={`rounded-full px-5 py-1.5 text-sm transition-colors ${lang === l ? "bg-gold text-night" : "text-haze hover:text-moon"}`}
              >
                {LANG_LABEL[l]}
              </button>
            ))}
          </div>
        ) : null}

        {run?.build ? (
          <ol className="-mx-6 flex snap-x gap-4 overflow-x-auto px-6 pb-2 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
            {run.build.sets[lang].cards.map((c, i) => (
              <li key={i} className="w-56 shrink-0 snap-start md:w-auto">
                <a href={cardUrl(run.build!, lang, i, 1080)} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cardUrl(run.build!, lang, i)}
                    alt={`${i + 1}번째 카드: ${c.title.replace(/\n/g, " ")}`}
                    width={540}
                    height={675}
                    className="aspect-[4/5] w-full rounded-2xl bg-dusk"
                  />
                </a>
              </li>
            ))}
            <li className="w-56 shrink-0 snap-start md:w-auto">
              <div className="flex aspect-[4/5] flex-col justify-between rounded-2xl border border-dashed border-ridge p-5">
                <div>
                  <h3 className="mb-3 text-sm text-haze">해시태그</h3>
                  <p className="leading-relaxed text-gold">
                    {(run.drafts?.[lang] ?? run.drafts?.ko)?.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}
                  </p>
                </div>
                <p className="text-xs text-haze">카드를 누르면 1080×1350 원본 PNG가 열립니다.</p>
              </div>
            </li>
          </ol>
        ) : run?.drafts?.ko ? (
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(run.drafts[lang] ?? run.drafts.ko).cards.map((c, i) => (
              <li key={i} className="rounded-2xl border border-ridge bg-dusk/40 p-4">
                <p className="text-xs text-haze">{i + 1}장</p>
                <p className="mt-1 whitespace-pre-line font-serif font-bold">{c.title}</p>
                <p className="mt-2 text-sm text-haze">{c.body}</p>
              </li>
            ))}
          </ol>
        ) : null}

        {run?.drafts?.ko ? (
          <div className="rounded-2xl border border-ridge bg-dusk/40 p-6">
            <h3 className="mb-2 text-sm text-haze">인스타그램 캡션 ({LANG_LABEL[run.drafts[lang] ? lang : "ko"]})</h3>
            <p className="max-w-3xl whitespace-pre-line leading-relaxed">{(run.drafts[lang] ?? run.drafts.ko).caption}</p>
          </div>
        ) : null}

        {run?.design || run?.verify || run?.final ? (
          <div className="grid gap-4 md:grid-cols-3">
            {run.design ? (
              <div className="rounded-2xl border border-ridge p-5">
                <h3 className="mb-2 text-sm text-haze">디자인 설계</h3>
                <p className="text-sm leading-relaxed">{run.design.reason}</p>
              </div>
            ) : null}
            {run.verify ? (
              <div className="rounded-2xl border border-ridge p-5">
                <h3 className="mb-2 text-sm text-haze">교차 검증 ({run.verify.verdict})</h3>
                <p className="text-sm leading-relaxed">{run.verify.summary}</p>
                <p className="mt-2 text-xs text-haze">
                  도구 비교: {run.verify.toolCheck.mismatches.length ? run.verify.toolCheck.mismatches.join(" / ") : "문구·그림 불일치 없음"}
                </p>
              </div>
            ) : null}
            {run.final ? (
              <div className="rounded-2xl border border-ridge p-5">
                <h3 className="mb-2 text-sm text-haze">최종 검수 ({run.final.verdict})</h3>
                <p className="text-sm leading-relaxed">{run.final.summary}</p>
                {run.final.notes.length ? (
                  <ul className="mt-2 space-y-1 text-xs text-haze">
                    {run.final.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {run?.finished && run.build && run.drafts ? (
          <div className="rounded-2xl border border-gold/50 bg-dusk/60 p-6">
            {run.approved ? (
              <div className="space-y-3">
                <h3 className="font-serif text-xl font-bold">게시될 내용 미리보기</h3>
                <p className="text-sm text-haze">
                  {label} · 인스타그램·스레드 · 한국어·영어·일본어 각 {run.build.sets.ko.cards.length}장, 모두 {LANGS.length * run.build.sets.ko.cards.length}장
                </p>
                <p className="text-sm text-haze">
                  이 서비스는 실제로 게시하지 않습니다. 미리보기까지만 만들고, 실제 게시는 사람이 따로 합니다.
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p>
                  에이전트 단계가 모두 끝났습니다. 카드와 캡션을 확인하고 승인하면 게시될 내용 미리보기를 만듭니다.
                </p>
                <button
                  type="button"
                  onClick={approve}
                  className="rounded-xl bg-gold px-6 py-3 font-semibold text-night transition hover:brightness-110"
                >
                  승인하고 미리보기
                </button>
              </div>
            )}
          </div>
        ) : null}

        {run && run.logs.length ? (
          <details className="rounded-2xl border border-ridge p-5">
            <summary className="cursor-pointer text-sm text-haze">실행 로그 ({run.logs.length}번 호출)</summary>
            <div className="mt-4 overflow-x-auto">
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
                  {run.logs.map((l, i) => (
                    <tr key={i} className="border-b border-ridge/60">
                      <td className="py-2 pr-4">
                        {l.stage}. {l.label}
                      </td>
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
          </details>
        ) : null}

        {!run ? (
          <p className="text-sm text-haze">
            검수·검증하는 에이전트는 읽기만 할 수 있고, 카드 그림은 에이전트가 아니라 정해진 도구가 그립니다. 마지막
            게시는 언제나 사람이 누릅니다.
          </p>
        ) : null}
      </section>
    </>
  );
}
