import Image from "next/image";
import Link from "next/link";
import run from "@/data/example-run.json";
import { Composer } from "./components/composer";

const stages = [
  { name: "접수", who: "PM", what: "주제·계정·글 성격 확인" },
  { name: "문안", who: "writer", what: "카드 일곱 장 문구와 캡션" },
  { name: "문안 검수", who: "judge", what: "사실·오탈자·번역 판정" },
  { name: "디자인 설계", who: "card-designer", what: "색·글꼴·배치 설계서" },
  { name: "카드 구현", who: "card-builder", what: "HTML → 1080×1350 PNG" },
  { name: "교차 검증", who: "card-verifier", what: "문구와 카드 글자 대조" },
  { name: "최종 검수", who: "judge", what: "그림까지 공개 가능 판정" },
  { name: "승인", who: "사람", what: "게시될 내용 미리보기" },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-24 px-6 pb-24 pt-8">
      <header className="flex items-center justify-between text-sm">
        <span className="font-serif text-base font-bold text-moon">카드 공방</span>
        <Link href={`/runs/${run.id}`} className="text-haze underline-offset-4 hover:text-moon hover:underline">
          지난 실행 기록 보기
        </Link>
      </header>

      <Composer />

      <section className="space-y-6" aria-labelledby="example-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="example-title" className="font-serif text-2xl font-bold">
            에이전트 팀이 끝까지 만든 결과
          </h2>
          <Link href={`/runs/${run.id}`} className="text-sm text-gold underline-offset-4 hover:underline">
            {run.topic} · 실행 기록
          </Link>
        </div>
        <ol className="-mx-6 flex snap-x gap-3 overflow-x-auto px-6 pb-2 lg:mx-0 lg:grid lg:grid-cols-7 lg:overflow-visible lg:px-0">
          {Array.from({ length: 7 }, (_, i) => (
            <li key={i} className="w-40 shrink-0 snap-start lg:w-auto">
              <Image
                src={`/examples/winter-sleep/ko/s${i + 1}.jpg`}
                alt={`겨울 밤 수면 루틴 카드 ${i + 1}번째`}
                width={1080}
                height={1350}
                className="rounded-2xl"
                sizes="(min-width: 1024px) 150px, 160px"
              />
            </li>
          ))}
        </ol>
        <p className="text-sm text-haze">한국어·영어·일본어 각 일곱 장, 모두 21장을 만들고 사람 승인 앞에서 멈췄습니다.</p>
      </section>

      <section className="space-y-8" aria-labelledby="flow-title">
        <h2 id="flow-title" className="font-serif text-2xl font-bold">
          한 번 실행하면 거치는 여덟 단계
        </h2>
        <ol className="grid gap-px overflow-hidden rounded-2xl bg-ridge sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((s, i) => (
            <li key={s.name} className={`p-5 ${i === 1 ? "bg-dusk" : "bg-night"}`}>
              <div className="flex items-baseline gap-3">
                <span className="font-serif text-2xl font-bold text-gold/80 tabular-nums">{i}</span>
                <span className="font-semibold">{s.name}</span>
              </div>
              <p className="mt-2 text-sm text-haze">{s.what}</p>
              <p className="mt-3 text-xs text-haze/70">{s.who}</p>
            </li>
          ))}
        </ol>
        <p className="text-sm text-haze">
          위 화면의 실행 버튼은 지금 1단계(문안)까지 돌립니다. 검수하는 에이전트는 읽기만 할 수 있고, 마지막 게시는
          언제나 사람이 누릅니다.
        </p>
      </section>

      <footer className="border-t border-ridge pt-6 text-sm text-haze">
        이 서비스는 SNS에 게시하지 않습니다. 데모 코드가 있어야 실행할 수 있고, 코드가 없으면 지난 실행 기록만 볼 수
        있습니다.
      </footer>
    </main>
  );
}
