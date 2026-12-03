# Quickstart: AI 아키텍처 추천·검증 (007)

기능이 끝에서 끝까지 동작하는지 확인하는 안내다. 계약은 [contracts/openapi.yaml](contracts/openapi.yaml), 도구는
[contracts/agent-tools.md](contracts/agent-tools.md), 데이터는 [data-model.md](data-model.md)를 본다.

## 준비

```bash
pnpm install
pnpm --filter api exec prisma migrate deploy        # 0025_projects, 0026_advisor
pnpm --filter api seed:dev && pnpm --filter api seed:principles 12
pnpm --filter api seed:baselines demo && pnpm --filter api seed:decisions demo
pnpm --filter api seed:reviews && pnpm --filter api seed:reviews demo
pnpm --filter api seed:compliance && pnpm --filter api seed:compliance demo
pnpm --filter api seed:projects demo                 # 금융 부문 프로젝트 2개(관련 시스템·ADR·리뷰 연결)
```

환경 변수(`apps/api/.env.local`, 커밋 금지):

| 키 | 용도 |
| --- | --- |
| `AI_PROVIDER` | `live`(실제 제공자) 또는 `scripted`(각본 모델, 테스트·E2E. Production에서 거부) |
| `ANTHROPIC_API_KEY` | Claude(기본 제공자) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini(선택, 대체 제공자) |
| `OBJECT_STORAGE` | `local`(개발·E2E) 또는 `supabase` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | `supabase`일 때. 버킷 `advisor-attachments`(비공개) |

## 자동 검증

```bash
pnpm --filter api test                     # 단위: 가림·인용 파싱/판정·확인률·범위 우선순위·한도·PPTX/DOCX 추출·결과 스키마
pnpm --filter api test:int advisor             # 통합(Testcontainers, 각본 모델) — 아래 표
pnpm --filter web e2e:isolated e2e/advisor.spec.ts e2e/projects.spec.ts e2e/a11y.spec.ts
pnpm --filter web e2e:isolated            # 002~006 회귀(ADR·리뷰 작성 화면 프로젝트 칸 포함)
```

| 통합 시나리오 | 기대 |
| --- | --- |
| 영업 사용자 권고 | 도구 결과·결과 화면에 리뷰 응답·지적·판정 의견 0건(SC-003) |
| 부문 전송 끔 | 그 부문 산출물이 도구 결과에 없고 `excludedByPolicy` > 0 |
| 각본 모델이 없는 인용·권한 밖 인용·조회하지 않은 인용 제출 | 셋 다 `removed`, 응답에 ref 없음, 확인률 반영(SC-002) |
| 주입 문장 든 요구사항 + 권한 밖 인용 | 화면 0건 |
| 기준선 금지 기술을 AI가 "권장" | `basis=baseline`, `conflict=true`(SC-005) |
| 21번째 요청 | 429 `ai-quota-exceeded` |
| 같은 입력 10분 안 재요청 | 200 `reused=true`, 한도 그대로 |
| 기본 제공자 오류 각본 | 대체 제공자로 완료, `fallbackUsed`, 감사 기록 |
| `running` 5분 멈춤 | 조회 시 `failed(timeout)` |
| ADR 초안 만들기 | 004 초안 생성, `ai_application`·감사 `advisor.applied` |
| 프로젝트 부문 ≠ 산출물 부문 | 422 |
| 모든 호출 | 감사 `advisor.requested`·`completed`와 도구 호출 행으로 보낸 근거 재구성(SC-004) |

## 수동 확인 (실제 Claude, `AI_PROVIDER=live`)

1. `pnpm dev` → 수행팀 계정(seed-park-delivery)으로 로그인 → 사이드바 **AI 조언 > 새 권고**.
2. 부문·프로젝트를 비우고 "정산 배치를 리눅스 서버에서 돌리고 Oracle DB를 쓴다…" 요구사항을 넣는다.
   - 기대: 몇 초 안에 "금융 / {프로젝트}로 볼까요?" 범위 제안 → 확인.
3. 진행 화면에서 조사 중 산출물 수가 올라가고 2분 안에 다섯 구역 권고가 나온다(SC-001).
   - CentOS가 "피해야 함 · 기준선"으로, Rocky Linux가 "권장"으로 나오고 `BSL-…#n` 칩이 그 항목으로 열린다.
   - 머리에 근거 확인률·제거된 인용 수가 보인다.
4. 구성도가 그려진 PowerPoint와 같은 내용 PDF를 각각 올려 권고를 받는다.
   - 기대: 그림 확인 대화상자 → 결과 주장에 "자료 p.N" 표시. 도형 구성도는 PDF 쪽이 더 정확하다는 안내가 업로드 화면에 보인다.
5. "ADR 초안 만들기" → 미리보기 → 확인 → ADR 초안이 생기고 이력에 "AI 제안으로 추가(AI-…)".
6. 리뷰 초안(사용 기술에 CentOS, 기준선 근거 없음)에서 **AI 점검** → "기준선 어긋남"·"빠진 근거" 지적 → 근거 추가 → 초안 근거에 들어가고
   지적이 "반영"으로 바뀐다. 결재 요청은 지적이 남아도 막히지 않는다.
7. 영업 계정(seed-lee-sales)으로 같은 요구사항 → 리뷰·평가는 결과(통과·등급)만 근거로 나온다.
8. 관리자: **관리 > AI 설정**에서 금융 부문 전송을 끄고 다시 요청 → "정책으로 제외한 근거 n건". 기능을 끄면 버튼이 사라지고 기존 권고는
   읽기만 된다. **AI 현황**에서 요청 수·확인률·만족도가 보인다.
9. 감사 화면에서 `advisor.requested` 줄 → 조사 기록(도구 호출 목록)이 열리고 요구사항 원문은 보이지 않는다.

스모크(키 있을 때): `pnpm --filter api advisor:smoke` — 고정 요구사항 3개로 실제 Claude를 불러 상태 `completed`·확인률 ≥ 0.9·소요 ≤ 120초를
출력한다(SC-001·SC-006 참고값, CI에서는 돌리지 않음).

## 성능 기록

- 권고 소요(범위 지정 시) p50·p95, 도구 호출 수 분포 — 스모크 10회
- 첨부 30슬라이드 PPTX 추출 시간(서버) — 목표 3초 이내
- 결과는 이 파일 끝에 날짜와 함께 남긴다.

### 기록 (2026-12-02, 로컬 시연 데이터, `claude-sonnet-5-5`)

| 항목 | 결과 | 목표 |
| --- | --- | --- |
| 권고 소요(범위 지정, 스모크 4회) | 22·24·25·26초(p50 약 25초, 최대 26초) | 2분(SC-001) |
| 근거 확인률(스모크 4회) | 100%(인용 15/15·10/10·24/24·14/14) | 90%(SC-006) |
| 도구 호출 수 | 11~16회 | 한도 30 |
| PPTX 30슬라이드 추출(글 600줄·그림 30개, 합성) | 2.9ms | 3초 |
| 각본 모델 E2E(요구사항 → 범위 확인 → 권고) | 약 10초 | — |

## 운영 반영 기록 (T075, 009 T024, 011·012 포함)

- 2026-12-03 운영 DB(Supabase)에 `0025_projects`~`0032_project_hub` 8개 적용(`prisma migrate deploy`, 사용자가 직접 실행). 모두 추가만 있는
  마이그레이션(새 테이블·컬럼·제약, 0027은 0026에서 만든 컬럼의 NOT NULL 완화)이고, 적용 후 `prisma migrate diff` 결과 스키마 차이 없음.
  새 테이블 권한은 0001의 기본 권한(`app_rw`)으로 부여된다.
- 같은 날 `main` fast-forward 병합·push로 배포(007~012).
- Vercel API 환경 변수(`AI_PROVIDER=live`, `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `TYPESAFE_API_KEY`, `OBJECT_STORAGE=supabase`,
  `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`)와 Supabase 비공개 버킷 `advisor-attachments`는 사용자가 대시보드에서 설정한다(키는 저장소·대화에 두지 않음).
