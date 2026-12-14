import { neon } from "@neondatabase/serverless";

// 실행 기록 저장소(Neon Postgres). 실행 한 번 = runs 한 줄, 단계 결과는 data(JSON)에 통째로 둔다.

export type RunStatus = "running" | "stopped" | "done" | "approved";

export type RunRow = {
  id: string;
  created_at: string;
  updated_at: string;
  topic: string;
  account: string;
  purpose: string;
  status: RunStatus;
  cost_usd: number;
  seconds: number;
  data: unknown;
};

export const hasDb = () => !!process.env.DATABASE_URL;

function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL이 없습니다.");
  return neon(url);
}

let ready: Promise<void> | null = null;
function ensureTable() {
  ready ??= (async () => {
    const q = sql();
    await q`create table if not exists runs (
      id text primary key,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      topic text not null,
      account text not null,
      purpose text not null,
      status text not null default 'running',
      cost_usd numeric not null default 0,
      seconds integer not null default 0,
      data jsonb not null default '{}'::jsonb
    )`;
    await q`create index if not exists runs_created_at on runs (created_at desc)`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

// 오늘(한국 시간) 시작한 실행 수. 하루 실행 횟수 제한에 쓴다.
export async function countToday(): Promise<number> {
  await ensureTable();
  const rows = await sql()`select count(*)::int as n from runs
    where created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul')`;
  return (rows[0]?.n as number) ?? 0;
}

export async function createRun(r: { id: string; topic: string; account: string; purpose: string }) {
  await ensureTable();
  await sql()`insert into runs (id, topic, account, purpose) values (${r.id}, ${r.topic}, ${r.account}, ${r.purpose})`;
}

export async function updateRun(id: string, r: { status: RunStatus; costUsd: number; seconds: number; data: unknown }) {
  await ensureTable();
  const rows = await sql()`update runs set
      status = ${r.status}, cost_usd = ${r.costUsd}, seconds = ${Math.round(r.seconds)},
      data = ${JSON.stringify(r.data)}::jsonb, updated_at = now()
    where id = ${id} returning id`;
  return rows.length > 0;
}

export async function getRun(id: string): Promise<RunRow | null> {
  await ensureTable();
  const rows = await sql()`select id, created_at, updated_at, topic, account, purpose, status,
      cost_usd::float8 as cost_usd, seconds, data from runs where id = ${id}`;
  return (rows[0] as RunRow | undefined) ?? null;
}

export async function listRuns(limit = 50): Promise<Omit<RunRow, "data">[]> {
  await ensureTable();
  const rows = await sql()`select id, created_at, updated_at, topic, account, purpose, status,
      cost_usd::float8 as cost_usd, seconds from runs order by created_at desc limit ${limit}`;
  return rows as Omit<RunRow, "data">[];
}
