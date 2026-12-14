"use client";

import { useEffect, useRef, useState } from "react";
import { CardFace } from "./card-face";
import {
  ACCOUNTS,
  PURPOSES,
  TOPIC_MAX,
  type AccountId,
  type DraftResponse,
  type PurposeId,
} from "@/app/lib/options";

type State =
  | { kind: "idle" }
  | { kind: "running"; startedAt: number }
  | {
      kind: "done";
      result: Extract<DraftResponse, { ok: true }>;
      topic: string;
      handle: string;
    }
  | { kind: "error"; message: string };

export function Composer() {
  const [topic, setTopic] = useState("");
  const [account, setAccount] = useState<AccountId>(ACCOUNTS[0].id);
  const [purpose, setPurpose] = useState<PurposeId>("info");
  const [code, setCode] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [elapsed, setElapsed] = useState(0);
  const resultRef = useRef<HTMLElement>(null);

  const handle = ACCOUNTS.find((a) => a.id === account)!.label;
  const running = state.kind === "running";

  useEffect(() => {
    if (state.kind !== "running") return;
    const id = setInterval(
      () => setElapsed(Math.floor((Date.now() - state.startedAt) / 1000)),
      500,
    );
    return () => clearInterval(id);
  }, [state]);

  useEffect(() => {
    if (state.kind === "done") resultRef.current?.focus();
  }, [state.kind]);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!topic.trim() || !code.trim() || running) return;
    setElapsed(0);
    setState({ kind: "running", startedAt: Date.now() });
    try {
      const res = await fetch("/api/draft", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-demo-code": code.trim(),
        },
        body: JSON.stringify({ topic: topic.trim(), account, purpose }),
      });
      const data = (await res.json()) as DraftResponse;
      if (data.ok)
        setState({ kind: "done", result: data, topic: topic.trim(), handle });
      else setState({ kind: "error", message: data.error });
    } catch {
      setState({
        kind: "error",
        message:
          "서버에 닿지 못했습니다. 인터넷 연결을 확인하고 다시 실행해 주세요.",
      });
    }
  }

  return (
    <>
      <form onSubmit={run} className="grid gap-10 lg:grid-cols-12 lg:gap-x-12">
        <div className="space-y-5 lg:col-span-5 lg:row-start-1 lg:self-end">
          <h1 className="font-serif text-4xl font-extrabold leading-tight sm:text-5xl">
            주제 한 줄로
            <br />
            카드 일곱 장
          </h1>
          <p className="max-w-md leading-relaxed text-haze">
            카드에 주제를 적고 실행하면, 글쓰기 에이전트가 표지부터 마무리까지
            일곱 장의 문구와 캡션을 씁니다. 게시는 하지 않습니다.
          </p>
        </div>

        <div className="lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div className="relative mx-auto max-w-md">
            <span
              className={`moon-glow pointer-events-none absolute -inset-10 rounded-full bg-gold/10 blur-3xl ${running ? "" : "opacity-60"}`}
              aria-hidden
            />
            <div className="card relative flex flex-col rounded-[28px] p-7 ring-1 ring-transparent transition focus-within:ring-gold/50">
              <div className="flex items-center justify-between text-xs text-moon/80">
                <span>{handle}</span>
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
                  <span
                    key={i}
                    className="h-1.5 w-1.5 rounded-full bg-moon/30"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="space-y-8 lg:col-span-5 lg:row-start-2">
          <fieldset className="space-y-3">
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
              disabled={running || !topic.trim() || !code.trim()}
              className="rounded-xl bg-gold px-6 py-3 font-semibold text-night transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {running ? "문안 쓰는 중…" : "문안 만들기"}
            </button>
          </div>

          <p role="status" aria-live="polite" className="min-h-6 text-sm">
            {state.kind === "running" && (
              <span className="text-haze">
                글쓰기 에이전트가 일곱 장을 쓰고 있습니다 · {elapsed}초 (보통
                15초 안팎)
              </span>
            )}
            {state.kind === "error" && (
              <span className="text-[#f0a3a3]">{state.message}</span>
            )}
          </p>
        </div>
      </form>

      {state.kind === "done" && (
        <section
          ref={resultRef}
          tabIndex={-1}
          className="space-y-6 focus:outline-none"
          aria-label="만든 문안"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-2xl font-bold">{state.topic}</h2>
            <p className="text-sm text-haze">
              {state.result.seconds}초 · 토큰{" "}
              {state.result.tokens.toLocaleString()}개 · 비용 $
              {state.result.costUsd.toFixed(3)}
            </p>
          </div>
          <ol className="-mx-6 flex snap-x gap-4 overflow-x-auto px-6 pb-2 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
            {state.result.draft.cards.map((c, i, all) => (
              <li key={i} className="w-56 shrink-0 snap-start md:w-auto">
                <CardFace
                  handle={state.handle}
                  title={c.title}
                  body={c.body}
                  index={i}
                  total={all.length}
                />
              </li>
            ))}
            <li className="w-56 shrink-0 snap-start md:w-auto">
              <div className="flex aspect-[4/5] flex-col justify-between rounded-2xl border border-dashed border-ridge p-5">
                <div>
                  <h3 className="mb-3 text-sm text-haze">해시태그</h3>
                  <p className="leading-relaxed text-gold">
                    {state.result.draft.hashtags
                      .map((h) => (h.startsWith("#") ? h : `#${h}`))
                      .join(" ")}
                  </p>
                </div>
                <p className="text-xs text-haze">
                  카드 일곱 장 + 캡션을 글쓰기 에이전트 한 명이 썼습니다.
                </p>
              </div>
            </li>
          </ol>
          <div className="rounded-2xl border border-ridge bg-dusk/40 p-6">
            <h3 className="mb-2 text-sm text-haze">인스타그램 캡션</h3>
            <p className="max-w-3xl whitespace-pre-line leading-relaxed">
              {state.result.draft.caption}
            </p>
          </div>
          <p className="text-sm text-haze">
            지금은 1단계(문안)까지만 돕니다. 검수·카드 그림·교차 검증 단계는
            다음에 붙입니다.
          </p>
        </section>
      )}
    </>
  );
}
