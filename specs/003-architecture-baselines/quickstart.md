# Quickstart: 아키텍처 기준선 관리 검증

구현이 끝난 뒤 기준선 기능을 확인하는 절차다. 준비·실행 방법은 001 [quickstart.md](../001-common-foundation/quickstart.md),
002 [quickstart.md](../002-architecture-principles/quickstart.md)와 같다. API는 [contracts/openapi.yaml](contracts/openapi.yaml),
규칙은 [data-model.md](data-model.md)를 본다.

## 준비

```bash
pnpm install
pnpm --filter api exec prisma migrate deploy   # 0014~: 검토 테이블 이름 변경 · extends·댓글 anchor · 기술 목록 · 기준선
pnpm --filter api seed                         # 부문·조직·분류 기본값 + 기술 목록 약 60건
pnpm --filter api seed:dev                     # 002 시험 사용자 9명 + 시험 원칙
pnpm --filter api seed:baselines demo         # 아래 시험 기준선(근거 원칙 포함)
pnpm dev
```

seed 사용자는 002와 같다(김TA·이TA·박TA·서TA·오TA·최AA·윤AA·정영업·한수행, 모두 `capture` 메일·문자).

seed:baselines demo가 만드는 데이터(번호는 DB 상태에 따라 달라진다):

| 데이터 | 내용 |
| --- | --- |
| `PRN-TA-0001@v1` | 전사 공통 TA 원칙(승인) — 근거용 |
| `BSL-TA-0001@v1` | 전사 공통 TA "클라우드·데이터 기준선"(승인): PostgreSQL 14 이상 표준, Oracle 허용, Java 17 이상 표준, Java 8 이하 금지, CentOS 퇴출 예정(2027-06-30) |
| `BSL-TA-0002@v1` | 금융 TA 기준선(승인), 기반 `BSL-TA-0001@v1`: Oracle 금지(재정의), Kafka 표준(추가) |
| `BSL-TA-0003@v1` | 항공 TA 기준선(승인), 기반 없음: Oracle 검토 중(충돌 시험) |

## 자동 검사

- `pnpm --filter api test`
  - 기준선 본문 스키마, 버전 범위 파싱·표시·겹침, 유효 항목(상속·재정의·추가·중복 재정의), 검토 사전 검사, 충돌 판정
  - 검토 공통 모듈 도메인(002에서 이동, 기존 테스트 그대로)
- `pnpm --filter api test:int`
  - `baselines.int.spec.ts`: 작성 → 항목 번호 발급 → 요청 → 전원 승인, 근거 덮개·겹침·기한 거부, 개정 시 번호 유지,
    근거 원칙 개정 → 재검토 필요, 기반 개정 → 재검토 필요, 기한 경과 cron, 재검토 완료, 폐기·대체, 반출 권한,
    권한 없는 사용자의 목록·상세·검색·기준표·반출 404/403
  - `technologies.int.spec.ts`: 등록 중복 409, 병합 후 기준표 묶음, 관리자 외 수정 403
  - 002 `principles.int.spec.ts` 전부 그대로 통과(검토 테이블 이름 변경 후)
- `pnpm --filter web exec playwright test e2e/baselines.spec.ts e2e/principles.spec.ts e2e/a11y.spec.ts`
  - 기준선 워크플로 E2E(헌장 IV) + axe 라이트·다크. E2E는 실제 메일을 보내지 않는다(capture).

## 수동 시나리오

1. **작성(US1)**: 김TA로 로그인 → 새 기준선(금융, TA) → 근거 선택 창에 전사 공통·금융 범위 원칙만 보이는지 확인 →
   항목 3개 추가(그중 하나는 목록에 없는 기술을 즉시 등록) → 새로고침 후 항목·번호(#1~#3) 유지 확인.
2. **검사**: 같은 기술을 겹치는 범위로 하나 더 넣고 검토 요청 → "항목 #2·#4 범위 겹침"으로 막히는지. 퇴출 예정 항목에
   기한 없이 요청 → 막히는지. 금지 항목 대체 없음 → 경고만 뜨는지.
3. **상속(US1-8)**: 기반으로 `BSL-TA-0001` 지정 → 상속 항목이 흐리게 보이고 Oracle "재정의"로 금지 지정 → 상세에서
   "재정의 · 원래 허용" 표시 확인.
4. **검토(US2)**: 이TA·서TA를 검토자로 요청 → 이TA로 항목 #2에 댓글 → 김TA 알림 확인 → 둘 다 승인하면 정영업에게 보이는지.
5. **조회·인용(US3)**: 목록에서 "기술 카테고리 데이터베이스" + 검색 "Kafka" → 주소 공유 → 항목 인용 복사 결과가
   `BSL-TA-NNNN@v1 #3 Kafka` 형식인지, 인용 주소로 열면 행이 강조되는지.
6. **기준표(US4)**: 부문 "금융" → Oracle이 금지(재정의 · 공통은 허용)로만 보임. 부문 "항공" → Oracle 허용(공통)과
   검토 중(항공) 둘 다 "충돌" 표시. "충돌만 보기" 동작. CentOS에 "기한 지남". 김TA로 인쇄/PDF → 워터마크·감사 기록,
   정영업은 반출 버튼 없음.
7. **변경 전파(US5)**: 김TA가 `PRN-TA-0001` 개정 초안을 만들고 서TA·오TA가 승인 → `BSL-TA-0001` 담당자 할 일 "PRN-TA-0001@v2 승인으로 재검토
   필요" → `BSL-TA-0001` 개정 승인 → `BSL-TA-0002`에 재검토 필요(기반 개정) → 재검토 완료로 해제.
8. **기한 경과(FR-006b)**: `curl -H "Authorization: Bearer $CRON_SECRET" localhost:4000/api/v1/internal/cron/baseline-sunsets` (Vercel Cron과 같이 GET)
   → `BSL-TA-0001`에 재검토 필요와 "항목 #5 CentOS 퇴출 기한 지남" 할 일, 다시 호출해도 중복 없음.
9. **기술 관리**: 관리자로 분류 관리 → 기술 탭 → "Postgres"를 "PostgreSQL"로 병합 → 기준표에서 한 기술로 묶이는지.

## 성능 확인 (SC-005)

```bash
pnpm --filter api seed:baselines perf 100 50   # 기준선 100개 × 항목 50
```

목록 필터·검색과 `GET /baselines/radar`가 1초 안에 응답하는지 확인한다.
