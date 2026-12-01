# Quickstart: 아키텍처 컴플라이언스 평가

컴플라이언스 기능이 처음부터 끝까지 동작하는지 확인하는 안내다. 계약은 [contracts/openapi.yaml](contracts/openapi.yaml)을, 데이터는 [data-model.md](data-model.md)를 본다.

## 준비

```bash
pnpm install
pnpm --filter api prisma migrate deploy      # 0023~ 포함
pnpm --filter api prisma db seed             # 분류·기술 목록·기술 관계
pnpm --filter api seed:baselines demo        # 시연 기준선
pnpm --filter api seed:decisions demo        # 시연 ADR·시스템(예외 사유 ADR 포함)
pnpm --filter api seed:reviews demo          # 시연 리뷰(체크리스트 응답·지적사항)
pnpm --filter api seed:compliance            # 기본 평가표 "운영 시스템 정기 점검"·결재선 틀
pnpm --filter api seed:compliance demo       # 시연 회차·평가 3건·예외·시정 조치
pnpm dev                                      # api :4000, web :3000
```

시험 사용자는 `dev:user`, `dev:grant`로 만든다.

- 금융 TA 아키텍트 2명
- 금융 AA 아키텍트 1명
- 금융 수행팀 1명
- 금융 영업 1명
- 플랫폼 관리자 1명

메일·문자는 `MAIL_DRIVER=capture`, `SMS_DRIVER=capture`로 두어 실제로 보내지 않는다.

## 자동 검증

```bash
pnpm --filter api test                       # 도메인 단위(cmp@1·점수·기준선 대조·예외 기한·조치 전이)
pnpm --filter api test:int                   # compliance 통합 + 002~005 회귀(검토 공통 훅)
pnpm --filter web e2e:isolated compliance    # 컴플라이언스 평가 E2E(헌장 IV) + axe, dev 서버와 병행 가능
pnpm --filter web e2e:isolated a11y          # 셸 화면 접근성(현황판·목록·회차·관리 추가)
```

## 수동 시나리오

| # | 시나리오 | 기대 결과 | spec |
| --- | --- | --- | --- |
| 1 | 관리자로 금융 시스템 3개와 기본 평가표로 회차를 만들고 시작 | `CMP-NNNN` 3건 v1 작성 중이 생긴다. 평가표 버전이 고정되고 담당자 할 일이 생긴다. 같은 시스템을 다시 넣으면 기존 평가로 안내한다 | US1, SC-002 |
| 2 | 수행팀으로 자가 점검: "미충족"을 설명 없이 저장한 뒤 필수 미응답으로 제출 | 각각 막힌다(설명 필요, 남은 항목 번호) | US2-1·2 |
| 3 | 모두 응답해 제출한 뒤 응답을 고치려 함 | 잠겨 있다. 아키텍트가 보완 요청(사유)을 보내면 다시 열린다 | US2-4 |
| 4 | 금지 기술·기한 지난 퇴출 예정 기술을 사용 기술에 추가 | `B-1`·`B-2`가 즉시 생긴다. 예외 ADR이 있는 기술에는 "예외 승인(ADR-…)" 후보가 채워진다 | US4, SC-004 |
| 5 | 판정자가 항목을 열어 참고 증빙 확인 | 같은 근거의 `REV-…@vN C-n` 응답과 열린 `F-n`이 보이고, 인용하면 버전이 고정된다. 다른 부문 수행팀에게는 보이지 않는다 | US3 |
| 6 | 미준수 1건(시정 조치 없음)으로 결재 요청 | 사전 검사가 막는다. 시정 조치를 만들면 통과한다 | US5-5, FR-027 |
| 7 | 자체 예외(만료일)가 있는 평가를 그 근거 영역 아키텍트 없이 결재 요청 | 막히고, 필요한 근거 결재자가 보인다 | FR-024, SC-005 |
| 8 | 2단계 결재 승인 | 상태는 "예외 승인"이다. 준수율·등급이 화면·인쇄·현황판에서 같고, 본문·판정이 잠긴다. 1단계 반려 후 재요청하면 1단계부터 다시 한다 | US5, SC-006 |
| 9 | 영업으로 평가 상세·현황판·⌘K | 시스템·회차·상태·등급·준수율·조치 수만 보인다. 결재 요청 전 평가는 없다 | US7-3, SC-008 |
| 10 | 시정 조치 조치함 → 종결 | 준수율·등급은 그대로이고 "시정 완료"가 보인다 | US6-3 |
| 11 | 평가가 인용한 기준선을 개정 승인 | 1분 안에 "재검토 필요: 근거 BSL-… 개정"이 보이고, 재검토 완료 또는 재평가로 처리된다 | US8, SC-007 |
| 12 | 현황판에서 미준수 상위 근거를 누름 | 그 근거를 미준수로 판정한 평가 목록으로 간다. 기준선 상세에서도 같은 건수가 보인다 | US7-2, FR-047 |
| 13 | cron 수동 호출(`CRON_SECRET`) 2회 | 마감·기한·예외 만료 알림이 1번만 생긴다 | C17 |

## 성능 확인

```bash
pnpm --filter api seed:compliance perf      # 평가 3,000·시스템 200·회차 20 (운영에서는 거부)
```

목록 필터·검색·현황판 응답 시간을 측정해 이 문서에 기록한다(SC-003, 목표 2초).

측정 결과(2026-12-01, 로컬 PostgreSQL 17, 평가 3,000·시스템 200·회차 20, 적재 323초):

| 조회 | 시간 |
| --- | --- |
| 목록 첫 페이지 | 89ms |
| 목록 검색 "성능 시스템 17" | 21ms |
| 목록 등급 필터(미준수) | 63ms |
| 목록 열린 시정 조치 | 20ms |
| 목록(영업) | 60ms |
| 현황판(전체) | 1,148ms |
| 현황판(회차) | 80ms |
| 현황판(영업) | 1,239ms |

모두 SC-003 목표(2초) 안이다. 전체 현황판이 가장 느리므로 평가가 더 늘면 기간·회차 필터를 기본으로 둔다.

## 운영 반영

1. 운영 DB에 마이그레이션 0023~을 적용하고 `prisma migrate diff`로 차이가 없는지 확인한다.
2. `seed:compliance`(기본 평가표·결재선 틀)를 실행한다. `demo`·`perf`는 운영에서 실행하지 않는다.
3. `vercel.json`에 cron이 추가된 배포 후 첫 실행 로그를 확인한다.

## 운영 반영 기록 (T088)

- 2026-12-01 운영 DB(Supabase)에 `0023_reference_evidence`·`0024_compliance` 적용(`prisma migrate deploy`, 사용자 요청). 추가만 있는
  마이그레이션(enum 값·새 테이블·인덱스·제약)이고, 적용 후 `prisma migrate diff` 결과 스키마 차이 없음.
- 같은 날 `seed:compliance`(기본) 실행 — 평가표 "운영 시스템 정기 점검" 10항목과 결재선 틀(TA → 영역 무관) v1. 운영에 승인된
  원칙·기준선이 아직 없어 항목 근거는 비어 있다(평가표 관리 화면에서 나중에 인용). 앱 역할(`app_rw`)로 읽기 확인.
  demo·perf는 운영에 넣지 않는다(스크립트가 production에서 거부).
- 이후 `main` fast-forward 병합·push로 배포. 배포 후 Vercel Cron `compliance-deadlines`(매일 08:20 KST) 첫 실행 로그를 확인한다.
