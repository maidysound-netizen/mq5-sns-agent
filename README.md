# mq5-sns-agent

주제 한 줄을 받아 **인스타그램·스레드용 캐러셀 게시물**(한·영·일 문안 + 1080×1350 카드 21장)을 만드는 에이전트 팀 서비스. 메인퀘스트 5 과제다.

- 기획서: [PRD.md](PRD.md)
- 팀 구성: PM → 설계자(card-designer) → 구현자(card-builder) → 검증자(card-verifier, 읽기 전용) → 최종 검수 → **사람 승인**
- 게시는 하지 않는다. 배포판의 승인 버튼은 "게시될 내용 미리보기"까지만 만든다(dry-run).

## 지금 상태 (2026-12-14)

| 항목 | 상태 |
|---|---|
| PRD | v0.5 |
| 웹앱 뼈대 (Next.js) | ✅ 홈, 예시 실행 화면 |
| 예시 실행 기록 | ✅ "겨울 밤 수면 루틴" 실행 1건(카드 21장, 검증 3회, 단계별 시간·토큰) |
| 에이전트 루프·DB·렌더 함수 | ⏳ 아직 (PRD 10절 순서대로) |
| Vercel 배포 | ⏳ 아직 |

## 로컬 실행

```bash
npm install
npm run dev
```

브라우저에서 http://localhost:3000 을 연다.

## 환경변수

`.env.example`을 `.env.local`로 복사해 값을 넣는다. 키는 저장소에 올리지 않는다.

| 이름 | 용도 | 지금 필요 |
|---|---|---|
| `ANTHROPIC_API_KEY` | 에이전트 실행 | 루프 구현 후 |
| `DATABASE_URL` | Neon Postgres (실행 상태) | DB 연결 후 |
| `BLOB_READ_WRITE_TOKEN` | 카드 PNG 저장 (Vercel Blob) | 렌더 함수 후 |
| `DEMO_CODE` | 공개 데모 실행 비밀 코드 | 실행 버튼 후 |
| `DAILY_RUN_LIMIT` | 하루 실행 횟수 제한 | 실행 버튼 후 |

SNS 게시 토큰은 **넣지 않는다.** 배포판에는 게시 코드가 없다.

## 폴더

- `app/`: 화면 (Next.js App Router)
- `public/examples/winter-sleep/`: 예시 실행의 카드 이미지
- `data/example-run.json`: 예시 실행의 단계·판정·시간·토큰 기록
