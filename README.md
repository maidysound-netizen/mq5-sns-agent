# mq5-sns-agent · 카드 공방

주제를 한 줄 넣으면 에이전트 팀이 **인스타그램·스레드용 캐러셀 게시물**을 만듭니다. 결과는 한국어·영어·일본어 문안과 1080×1350 카드 21장입니다. 메인퀘스트 5 과제입니다.

- **배포 주소:** https://mq5-sns-agent.vercel.app
- **기획서:** [PRD.md](PRD.md)
- **평가 결과:** [docs/EVAL.md](docs/EVAL.md). 주제 5개 중 4개가 사람 개입 없이 승인 대기까지 갔고, 평균 116초·$0.335가 들었습니다.
- **화면 캡처:** [docs/screenshots/](docs/screenshots/)
- **실제로 올리지는 않습니다.** 마지막 승인 버튼은 "게시될 내용 미리보기"까지만 만듭니다.

## 써 보기

1. https://mq5-sns-agent.vercel.app 을 엽니다.
2. 주제, 계정, 글 성격을 고르고 데모 코드를 넣은 뒤 **카드 만들기**를 누릅니다. 데모 코드는 진행자에게 받습니다.
3. 단계표가 하나씩 켜지고, 약 2분 뒤 카드 21장과 캡션이 나옵니다.
4. 데모 코드가 없어도 **지난 실행 기록 보기**(`/history`)에서 실행 로그·판정·카드를 볼 수 있습니다.

## 에이전트 팀

| 단계 | 에이전트 | model | 하는 일 |
|---|---|---|---|
| 1 | writer · translator | opus | 한국어 카드 7장·캡션 → 영어·일본어 |
| 2 | judge | opus | 사실·표현·번역·길이 검수 (판정만) |
| 3 | card-designer | opus | 색 조합·라벨·장별 그림 설계 |
| 4 | card-builder | sonnet | 3개 언어 카드 명세 21장 |
| 5 | card-verifier | opus | 문안·설계서 ↔ 카드 대조 (판정만) |
| 6 | judge | opus | 실제 PNG 21장을 보고 공개 가능 판정 |
| 7 | 사람 | — | 승인 → 게시 미리보기 |

도구(코드)로 처리하는 일은 다음과 같습니다.
- 글자 수 세기: `countLengths`
- 문자 비교: `compareBuild`
- 카드 그리기: `renderCard`
- 실행 기록 저장: `createRun`·`updateRun`

자세한 설명은 PRD 3~6절에 있습니다.

## 화면

| 첫 화면 | 실행 기록 상세 |
|---|---|
| ![첫 화면](docs/screenshots/01-home.png) | ![실행 기록 상세](docs/screenshots/03-run-detail.png) |

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 값을 채운다
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

## 환경변수

키는 저장소에 올리지 않습니다. 배포판 값은 Vercel 환경변수에 있습니다.

| 이름 | 용도 |
|---|---|
| `ANTHROPIC_API_KEY` | 에이전트 실행 (Claude Agent SDK) |
| `DATABASE_URL` | Neon Postgres. 실행 기록 저장 (없으면 저장만 건너뜀) |
| `DEMO_CODE` | 실행 버튼에 필요한 코드 |
| `DAILY_RUN_LIMIT` | 하루 실행 횟수 (기본 20) |
| `VERIFIER_MODEL` | (실험용) `claude-sonnet-5-5`면 검증자를 sonnet으로 |

SNS 게시 토큰은 **넣지 않습니다.** 배포판에는 게시 코드가 없습니다.

## 폴더

- `app/page.tsx`, `app/components/composer.tsx`: 첫 화면과 실행 진행(PM 역할 코드)
- `app/api/stage/route.ts`: 단계별 에이전트 호출과 도구(`countLengths`, `compareBuild`)
- `app/lib/agent.ts`: Claude Agent SDK 호출 (`tools: []`, JSON 스키마 출력)
- `app/lib/render.tsx`, `app/api/card/route.ts`: 카드 PNG 그리기
- `app/lib/db.ts`, `app/api/runs/`, `app/history/`: 실행 기록 저장과 화면
- `docs/example-run/`, `data/example-run.json`: 처음 사람이 지켜보며 돌린 기준선 기록
