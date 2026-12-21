# 05. 횡단 관심사

[← 목차](README.md)

## 1. 권한 모델

근거: 헌장 II, ADR-0009·0019·0021·0029, 코드 `apps/api/src/shared/authz/{subject,actions,policy}.ts`.

### 주체(Subject)

요청마다 `SessionGuard`가 `SubjectReader`로 **활성 역할 부여**를 읽어 만든다(권한 변경이 다음 요청에 바로 반영, 캐시 없음).

```
Subject = { userId, active, assignments: [{ role, architectArea (AA|TA|DA|null), divisionCode (COMMON|FIN|AIR|LOG|MOB|null) }] }
```

`admin`·`auditor`는 전역 역할(부문 null). 나머지 역할은 부문에 묶인다. `common_dev`는 `COMMON` 부문 권한을 겸한다.

### 판정 함수

| 함수 | 용도 |
| --- | --- |
| `authorize(subject, action, resource)` | 산출물 단건 판정. `action` ∈ `artifact.read`·`write`·`review`·`metadata`·`export` |
| `authorizeAdmin(subject, action)` / `requireAdmin` | 관리 기능 판정(`users.manage`, `taxonomy.manage`, `audit.read`, `technology.*`, `system.*`, `review.gate.manage`, `review.template.edit`, `compliance.campaign.manage`, `compliance.template.edit`, `project.manage`, `ai.manage`) |
| `readScope(subject)` | 목록·검색용 SQL 조건의 재료: `all` / `none` / `scoped{approvedIn, unapprovedIn}` |
| `seesReviewProgressOnly`, `seesDivision`, `canManageProject`, `isDivisionArchitect` | 영역별 보조 판정 |

### 규칙 요약

| 행위 | 허용 |
| --- | --- |
| 읽기(승인본) | 관리자·감사자, 작성자, `COMMON` 산출물은 모두, 그 밖은 산출물 부문 중 하나에 역할이 있거나 작성·담당·참여자 |
| 읽기(미승인) | 작성·담당·참여자, 그 부문 아키텍트 |
| 읽기 예외 | REV·CMP는 그 부문에서 **영업 역할만** 가진 사용자에게 본문을 숨기고 진행 상태만(005 FR-031, 006 FR-041) |
| 쓰기 | 유형별 작성 가능 역할(아키텍트: 5종, 공통개발: BSL·ADR, 수행팀: REV·CMP·ADR) + 부문 일치. 아키텍트가 아니면 본인이 관여한 산출물만 |
| 검토 | 같은 부문·같은 영역 아키텍트, 또는 지정 검토자로 들어간 아키텍트(검토자 요건, ADR-0021) |
| 반출 | 관리자 또는 아키텍트(부문 무관) — 읽을 수 있는 것만. 모든 영역 공통(2026-12-07 결정) |

- **존재 숨김**: 다른 부문 산출물의 단건 거부는 403이 아니라 404로 응답한다(ADR-0009).
- **부문 집합**: 산출물은 부문을 1개 이상 가지며 "자원의 부문 중 하나라도"에 같은 규칙을 적용한다(ADR-0019). 원칙처럼 범위가 버전마다 다른 영역은
  승인 전까지 초안 범위와 승인본 범위의 합집합으로 노출을 판정한다(`shared/scope/document-scope.ts`).
- **UI 숨김은 권한 통제가 아니다**(헌장). 웹은 버튼을 숨기기도 하지만 모든 판정은 API가 한다.
- AI 도구도 같은 판정을 쓴다: 에이전트의 조회 도구는 **요청자 권한**으로 기존 공개 쿼리를 부른다.

## 2. 감사 이력

- 저장: `audit_entry`(행위자 ID·이메일, 시각, `action`, `target_type`/`target_id`, `before`/`after` JSON, `trace_id`, IP).
- 기록: 모든 모듈이 `audit.AuditRecorder.record()`를 부른다. 행위자·traceId·IP는 `requestContext`(AsyncLocalStorage)에서 채운다.
  cron·백그라운드 작업은 `traceId = 'system'`이거나 행위자를 명시한다.
- 불변: DB 트리거(UPDATE·DELETE·TRUNCATE 거부) + `app_rw`에서 UPDATE·DELETE·TRUNCATE 권한 회수(0001, ADR-0014). 감사 이력은 수정·삭제 API가 없다.
- 민감값 제거: `audit/domain/sanitize.ts`가 `token`·`tokenHash`·`code`·`codeHmac`·`challenge`·`challengeHash`·`cookie` 키를 버린다.
  휴대폰은 가린 값만 남긴다.
- 기록 대상(헌장): 로그인, 권한 변경, 생성·수정·상태 전이·승인·폐기, 반출(PDF·Excel), AI 요청·실패·범위 자동 확정·판정 호출.
- 조회: `GET /audit`(`audit.read`: 관리자·감사자), 웹 `admin/audit`.

## 3. 개인정보 암호화와 가림

| 대상 | 처리 | 위치 |
| --- | --- | --- |
| 휴대폰 번호 | AES-256-GCM 암호문(`phone_cipher`) + 표시용 끝 4자리(`phone_last4`). 화면은 `010-****-1234` | `shared/crypto/pii-cipher.ts`, 키 `PII_ENCRYPTION_KEY` |
| 인증 코드 | HMAC-SHA256(`AUTH_CODE_PEPPER`)만 저장 | `auth/infrastructure/hmac-code-hasher.ts` |
| 세션 토큰 | SHA-256만 저장 | `auth/application/secure-token.ts` |
| 로그 | pino `redact`: 쿠키·Authorization·내부 프록시 비밀·Set-Cookie·`*.email`·`*.code`·`*.token`·`*.phone`·`*.to` 등 | `shared/logging/logger.ts` |
| AI 입력 | 요구사항·추출 텍스트·채팅 질문에서 전화·이메일·주민번호·카드(Luhn)·계좌를 **결정적 정규식**으로 가린 뒤 저장·전송. 가림 개수만 기록 | `advisor/domain/redaction.ts` |

## 4. 외부 전송 통제 (AI)

헌장 VII: "외부 AI로 보내는 데이터는 사업부문 RBAC와 전송 정책을 따르고, 호출 내역을 감사 로그에 남긴다."

1. **요청자 권한**: 도구는 요청자가 지금 읽을 수 있는 것만 돌려준다.
2. **부문 전송 정책**: `ai_division_policy.external_transfer = false`인 부문의 산출물은 도구 결과에서 빠진다(`TransferPolicy`, 요청 시작 때 한 번 읽음).
   행이 없으면 허용, `COMMON`은 정책 대상이 아니다. 제외 건수는 `ai_request.excluded_by_policy`에 남는다.
3. **가림**: §3의 규칙으로 보낸 뒤가 아니라 **보내기 전** 가린다. 첨부 원본 전송(`sendMode = original`)은 사용자 확인이 필요하다.
4. **판정(011, ADR-0028)**: `JudgeGate`가 키·AI 켬·기능 스위치·부문 전송 통제를 모두 통과할 때만 가린 상태로 TypeSafe를 부르고, 호출마다 지표(`ai_judgment`)와 감사를 남긴다.
   실패·거부는 `null`로 기존 동작에 넘어간다.
5. **기록**: 요청·도구 호출(`ai_tool_call`)·실패·한도 도달을 DB와 감사에 남긴다. 관리 화면 `admin/ai`에서 지표를 본다.
6. **한도**: 사용자별 하루 권고 한도(`daily_limit`, 기본 20)와 채팅 한도(`chat_daily_limit`, 기본 50). 초과 시 429 `ai-quota-exceeded`.

## 5. 오류 응답 (RFC 9457)

- 도메인은 `DomainError(code, message, details)`를 던지고, 전역 `ProblemFilter`가 `application/problem+json`으로 바꾼다.
- 형태: `{ type: "/problems/<code>", title(한국어), status, detail?, traceId, errors?[{field, message}], data? }`. `rate-limited`는 `Retry-After` 헤더.
- 처리되지 않은 예외는 로그에 남기고 `internal`(500)로만 응답한다(스택·SQL 노출 없음).
- 코드 목록은 `shared/errors/domain-error.ts`의 `ErrorCode`(약 55개)와 `shared/problem/problem.ts` 카탈로그. 웹은
  `shared/lib/api/problem.ts`(`ApiError`)와 `messages/ko.json`의 `problem.<code>`로 사용자 문구를 고른다.
- 입력 검증: 전역 `ValidationPipe`(`whitelist`, `forbidNonWhitelisted`) + `@ValidBody(Dto)`. 정의되지 않은 필드는 400.
- 경로의 UUID 형식 오류는 400이 아니라 404(`uuidOr404`)로 응답해 존재를 드러내지 않는다.

## 6. API 계약 (OpenAPI → 생성 클라이언트)

```mermaid
flowchart LR
  ctrl["컨트롤러·DTO<br/>@nestjs/swagger 데코레이터"] -->|"pnpm --filter api openapi"| spec["apps/api/src/openapi.json<br/>(커밋)"]
  spec -->|"pnpm --filter @tig/api-client generate<br/>openapi-typescript"| types["packages/api-client/src/schema.d.ts"]
  types --> client["createApiClient()<br/>openapi-fetch"]
  client --> web["apps/web (client.ts / server.ts)"]
  spec -->|"런타임 그대로 제공"| scalar["/api/docs (Scalar)"]
  spec -->|"CI: pnpm openapi:check"| ci{"코드와 같은가?"}
```

- 명세는 런타임에 만들지 않고 커밋된 파일을 그대로 제공한다(ADR-0014). `openapi:check`는 앱을 `preview` 모드로 띄워 명세를 다시 만들고 파일과 다르면 실패한다.
- 웹은 생성 타입만 쓴다(헌장 III). 백엔드 DTO 변경은 클라이언트 재생성 후 웹 타입 검사에서 드러난다.
  클라이언트 재생성 자체를 CI가 검사하는지는 **[확인 필요]** — `openapi:check`는 `openapi.json`만 비교하고, `schema.d.ts` 일치는 웹 `typecheck`에 간접적으로 의존한다.
- 문서 UI: Production은 세션이 있어야 `/api/docs`가 열린다(`mountDocs({ requireSession })`).
- 호환성을 깨는 변경은 `/v2` 경로나 사전 공지(ADR-0003).

## 7. 검색

- 전역 검색(⌘K): `GET /search` → `search/application/search.query.ts`. 산출물 제목(`search_title`·`approved_title`)·본문 텍스트(`search_text`·`approved_text`)·
  관련 시스템 이름에 `ILIKE`(이스케이프 처리)를 쓰고, `pg_trgm` GIN 인덱스(0002·0011)가 받친다.
- 권한: `readScope`로 만든 SQL 조건을 같은 쿼리에 넣는다. 승인본은 `approvedIn` 부문, 미승인은 `unapprovedIn`(아키텍트 부문)·관여자만.
  REV·CMP를 진행 상태로만 보는 사용자에게는 ID·제목만 낸다.
- 본문 텍스트는 커널의 `PlainTextExtractors`(영역이 `body_schema`별로 등록)가 버전 저장 시 만든다.
- 목록 화면(원칙·기준선·ADR 등)은 각 영역 쿼리가 같은 권한 조건으로 거른다.
- AI 근거 검색(`search_artifacts` 도구, 070): 앞 6개 낱말을 기술·시스템 별칭으로 넓히고, 낱말마다 제목·코드에 맞으면 3점, 다른 곳에만 맞으면 1점을 더한다.
  범위 우선순위(프로젝트 → 시스템 → 부문 → 나머지)가 먼저고 그 안에서 점수순이다. 원칙·기준선·ADR은 `SearchApprovedQuery`가 현재 승인본만 찾는다.
  리뷰 요약·의견·지적과 평가 판정 의견은 각 영역의 `searchTerms`가 본문을 볼 수 있는 사람에게만 대조하고, 맞은 항목 번호(`matchedIn`)만 낸다.

## 8. i18n과 시간

- `next-intl`, 로케일 `ko` 고정, `timeZone: 'Asia/Seoul'`(`apps/web/src/i18n/request.ts`). 문자열은 `apps/web/src/messages/ko.json`.
- ESLint `i18next/no-literal-string`(JSX 텍스트와 `alt`·`title`·`placeholder`·`label`·`aria-label`)이 하드코딩 문자열을 막는다.
- API 오류 `title`은 한국어지만 화면은 오류 코드로 `messages`의 문구를 고른다.
- 저장은 UTC(`timestamptz`), 표시는 KST. API의 날짜 계산(기한·하루 한도)은 `shared/time/date.ts`의 KST 기준 도우미를 쓴다.

## 9. 접근성과 모션

- 목표: WCAG 2.1 AA(헌장 VI). Radix 기반 컴포넌트로 키보드·포커스를 확보하고(ADR-0002), E2E에 `@axe-core/playwright` 검사(`apps/web/e2e/a11y.spec.ts`)가 있다.
- 색: 의미 토큰만 참조(ADR-0006). 라이트 모드에서 시안을 텍스트·아이콘 단독 색으로 쓰지 않는다(대비 1.88:1). 상태는 **색 + 아이콘 + 한국어 레이블**로 표시한다.
- 브랜드(ADR-0011): 네이비 `#051469` 브랜드 영역, Pretendard 직접 호스팅, 출도착 보드 타일(영역 코드·인증 코드 입력).
- 모션: `apps/web/src/shared/ui/motion/`에 스프링 물리 기반 컴포넌트(goo-menu, segmented-control, hold-button, otp-code 등)를 **직접 구현**한다.
  라이선스가 확인되지 않은 designbookmark 원본은 복사하지 않고 저장소에 두지 않는다(ADR-0018). `prefers-reduced-motion: reduce`를 존중한다
  (`globals.css`, `spring.ts` 등) **[확인 필요: 모든 모션 컴포넌트가 감속 설정을 따르는지는 전수 확인하지 않음]**.

## 10. 관측성

- `TraceMiddleware`가 요청마다 `x-trace-id`(들어온 값이 형식에 맞으면 재사용, 아니면 UUID)를 정해 응답 헤더·로그·감사·problem 응답에 싣는다.
- pino 구조화 로그(`LOG_LEVEL`, 기본 info), 민감 경로 가림(§3).
- AI 지표: `GET /admin/ai/metrics`(호출 수·지연·실패·토큰·판정), 요청별 조사 기록 `GET /advisor/requests/{id}/trace`.
