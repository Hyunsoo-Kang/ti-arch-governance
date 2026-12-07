# 04. 주요 흐름

[← 목차](README.md)

모든 API 경로는 `/api/v1` 접두어를 가진다. 브라우저 요청은 웹의 `proxy.ts`를 거쳐 API로 간다([01 §2](01-context-and-containers.md#2-컨테이너-c4-l2)).
상태를 바꾸는 유스케이스는 `Database.transaction` 안에서 영역 행·커널·감사·할 일을 함께 쓴다.

## 1. 로그인

MVP 설정(`SMS_DRIVER=bypass`, `MAIL_DRIVER=smtp`) 기준이다. `SMS_DRIVER=twilio`면 3단계의 채널이 문자로 바뀐다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant W as 웹 (proxy.ts)
  participant A as API auth 모듈
  participant DB as PostgreSQL
  participant M as 메일(SMTP)

  U->>W: /login (세션 쿠키 없음)
  U->>W: POST /api/v1/auth/login/code {email}
  W->>A: rewrite + x-internal-proxy-secret, x-client-ip
  A->>A: 회사 도메인 확인(ALLOWED_EMAIL_DOMAINS), 가입 여부
  A->>DB: 발송 한도 확인(이메일당 1분 1회·1시간 5회, IP당 1시간 20회)
  A->>DB: verification_code 저장(코드는 HMAC만), 같은 브라우저의 이전 코드 무효
  A->>M: 6자리 코드 메일 (FIXED_CODE_EMAILS 계정은 발송 안 함)
  A->>DB: audit auth.code.sent
  A-->>U: 200 {channel, sentTo} + Set-Cookie tig_challenge
  U->>W: POST /api/v1/auth/login/verify {email, code} (tig_challenge 쿠키)
  W->>A: rewrite
  A->>DB: 챌린지·코드 대조(10분, 5회 시도, 1회용)
  A->>DB: session 생성(token SHA-256), auth_identity 기록, audit 로그인
  A-->>U: 200 + Set-Cookie tig_session(HttpOnly, Secure, Lax)
  U->>W: 이후 화면·API (쿠키 동반)
  W->>A: SessionGuard: 세션 확인 → 활성 역할로 Subject 구성
```

가입은 `/auth/signup/email-code`·`/auth/signup/sms-code`로 같은 챌린지에 두 코드를 보내고, `/auth/signup/check`(코드 미리 확인) 후
`/auth/signup/verify`로 두 코드를 함께 확인해 계정·세션을 만든다. 휴대폰 번호는 `PII_ENCRYPTION_KEY`로 암호화해 저장한다.

## 2. 산출물 작성 → 검토 요청 → 승인 (원칙·기준선·ADR)

공통 검토 모듈(`reviews.ReviewWorkflow`)의 "지정 검토자 전원 승인" 방식이다. 경로는 영역 모듈이 소유한다(예: `/principles/{code}/...`, `/baselines/...`, `/adrs/...`).

```mermaid
sequenceDiagram
  autonumber
  actor Au as 작성자(아키텍트)
  actor Rv as 검토자(아키텍트들)
  participant Ar as 영역 모듈 (principles 등)
  participant WF as reviews.ReviewWorkflow
  participant K as artifacts.ArtifactKernel
  participant EB as EventBus
  participant IB as inbox
  participant AU as audit

  Au->>Ar: POST /principles (초안)
  Ar->>K: create → 코드 발급(id_counter), v1 draft
  K->>AU: artifact.created
  Au->>Ar: PATCH /principles/{code}/versions/1 (If-Match/version)
  Ar->>K: editDraft (draft만 가능)
  Au->>Ar: GET .../reviewer-candidates
  Ar->>WF: candidates (요청자·편집자 제외, 검토자 요건 표시)
  Au->>Ar: POST .../review-request {reviewers}
  Ar->>WF: request
  WF->>Ar: profile.checkReady (본문·근거 검사)
  WF->>K: transition draft → in_review, 참여자 설정
  WF->>IB: 검토자마다 할 일
  WF->>AU: 검토 요청 기록
  Rv->>Ar: POST .../decisions {approve | reject, comment}
  Ar->>WF: decide (미해결 댓글이 있으면 거부)
  alt 반려
    WF->>K: transition in_review → rejected
    WF->>IB: 작성자에게 반려 알림
  else 마지막 검토자까지 전원 승인
    WF->>Ar: profile.beforeApproved (예: 기준선 재검사)
    WF->>K: transition in_review → approved (approved_at, 이전 승인본 superseded)
    K->>EB: artifact.version_approved
    EB->>K: OnVersionApproved: 하위 참조 needs_review + 담당자 할 일
    WF->>Ar: profile.afterApproved (부문 집합 맞춤 등)
  end
  K->>AU: artifact.transitioned (전후 상태)
```

- 승인 후 본문 변경은 `POST /{영역}/{code}/revisions`(새 버전 초안)로만 한다.
- 폐기는 `POST /{영역}/{code}/deprecation-request`(폐기 검토 후 `lifecycle = deprecated`). 폐기·대체된 산출물은 새로 참조할 수 없다.
- ADR 특수 규칙(ADR-0021): 수행팀·공통개발이 쓴 초안은 "제안"이며 검토를 요청할 수 없다. 같은 범위 아키텍트가 `takeover`(담당 이전)하거나
  `proposal-return`으로 돌려보낸다. 적용 범위의 승인 기준선과 자동 대조해 금지·퇴출 기술이 있으면 예외 사유와 그 기준선 쪽 아키텍트 검토를 요구한다
  (`ReviewProfile.reviewerRequirements`).
- 하위 담당자는 `DELETE .../needs-review`로 재검토 완료를 표시한다.

## 3. 리뷰 게이트 (005)

```mermaid
sequenceDiagram
  autonumber
  actor Ad as 관리자·아키텍트
  actor D as 수행팀
  actor S1 as 1단계 결재자
  actor S2 as 최종 결재자
  participant G as gate-reviews
  participant WF as reviews (단계 결재)
  participant K as artifacts 커널
  participant IB as inbox

  Ad->>G: 게이트·체크리스트·결재선 틀 관리 (/review-gates/*)
  D->>G: POST /reviews {system, gate, project?}
  G->>G: 시스템 회차(review_cycle) 찾거나 열기, 체크리스트 틀 버전 고정
  G->>K: REV 산출물 v1 draft (rev@1)
  D->>G: PUT /reviews/{code}/versions/1 (응답·설계 요약·기술·근거)
  D->>G: GET /reviews/{code}/readiness
  G-->>D: problems(필수 미응답, 앞 게이트 미통과, 폐기된 근거) / warnings(기준선 어긋남)
  D->>G: POST .../review-request {단계별 결재자}
  G->>WF: requestStages (단계 1..n, 단계당 1명)
  WF->>IB: 1단계 결재자 할 일
  S1->>G: POST .../decisions approve
  G->>WF: decide (현재 단계만 가능, not-your-turn)
  WF->>IB: 다음 단계 할 일
  S2->>G: POST .../decisions approve {result pass 또는 conditional}
  G->>WF: checkFinal → 커널 approved → afterApproved(결과 기록)
  opt 조건부 통과
    S2->>G: POST /reviews/{code}/findings (심각도·근거·담당·기한)
    D->>G: POST .../findings/{no}/transitions (조치함)
    G->>G: 모든 지적이 닫히면 자동 통과 (review.result_auto_passed)
  end
```

영업 역할만 가진 사용자는 리뷰 본문을 볼 수 없고 진행 상태만 받는다(정책 `readsReviewOnlyAsSales`). 지적 기한은 cron이 알린다(§8).

## 4. 컴플라이언스 회차 (006)

```mermaid
sequenceDiagram
  autonumber
  actor Ar as 관리자·아키텍트
  actor D as 수행팀(자가 점검 담당)
  actor J as 시스템 부문 아키텍트(평가 담당)
  actor St as 단계 결재자
  participant C as compliance
  participant B as baselines.BaselineConformance
  participant IB as inbox

  Ar->>C: POST /compliance/templates (+versions, approval-line)
  Ar->>C: POST /compliance/campaigns {template, dueOn, divisions}
  Ar->>C: POST /compliance/campaigns/{id}/targets (시스템·담당)
  Ar->>C: POST /compliance/campaigns/{id}/start
  C->>C: 평가표·결재선 틀 버전 회차에 고정
  loop 대상 시스템마다
    C->>B: 사용 기술(ADR·리뷰 초기값) 기준선 대조 → B-n 항목
    C->>C: CMP 산출물 v1 생성 (cmp@1, K-n 항목)
    C->>IB: 자가 점검 담당 할 일
  end
  D->>C: PATCH .../self-check (응답·증빙 인용: 리뷰 C-n/F-n, ADR)
  D->>C: POST .../self-check/submission (필수 응답 검사 후 잠금)
  C->>IB: 평가 담당 할 일
  opt 011 사전 판정
    J->>C: POST /advisor/compliance/.../prejudgment (제안만, 신뢰도 표시)
  end
  J->>C: PATCH .../judgment (준수·미준수·예외 승인·해당 없음)
  J->>C: POST .../review-request (단계 결재)
  St->>C: POST .../decisions
  C->>C: 마지막 단계 승인 → 준수율·등급 잠금, 예외가 있으면 "예외 승인"
  J->>C: POST .../actions (미준수 항목 시정 조치 A-n)
```

수시 평가(`POST /compliance/assessments`)는 회차 없이 시스템 부문 아키텍트가 연다. 보완 요청은 `self-check/return`. 현황판은
`/compliance/dashboard`, 시스템 추이는 `/systems/{id}/compliance`.

## 5. AI 권고 (007·009·011)

ADR-0023·0026. 요청은 202로 받고 `BackgroundRunner`(Vercel `waitUntil`)에서 이어 돈다. 화면은 `GET /advisor/requests/{id}`를 2초마다 조회한다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 요청자
  participant API as advisor RequestService
  participant R as AgentRunner (waitUntil)
  participant T as 읽기 전용 도구
  participant LLM as AdvisorModel (Claude, 대체 Gemini)
  participant V as 검증기
  participant J as JudgeGate (TypeSafe)
  participant L as LayoutRunner
  participant DB as PostgreSQL

  U->>API: POST /advisor/requests {requirement, attachments?, division?, project?}
  API->>API: AI 사용 가능(설정·키), 첨부 확인, 개인정보 가림(redact)
  API->>DB: 입력 해시로 최근 동일 요청 재사용 확인, 하루 한도 확인
  API->>DB: ai_request 생성, audit advisor.requested
  API-->>U: 202 {id}
  API->>R: background.run
  R->>DB: 부문별 외부 전송 정책(ai_division_policy) 로드
  alt 부문 미지정
    R->>LLM: 범위 단계 (list_divisions, find_projects → 제출 propose_scope, 최대 8회)
    R->>J: 범위 신뢰도 판정 (키·스위치가 켜졌을 때만)
    alt 신뢰도 높음
      R->>DB: 범위 자동 확정 (audit advisor.scope_auto_confirmed)
    else
      R->>DB: status awaiting_scope + 할 일
      U->>API: POST /advisor/requests/{id}/scope (사람 확인)
      API->>R: background.run (조사 재개)
    end
  end
  R->>DB: status researching
  loop 도구 호출 최대 30회
    LLM->>T: search_artifacts, get_artifact, get_project, get_system, check_technologies
    T->>T: 요청자 권한으로 공개 쿼리 호출, 전송 금지 부문 제외
    T->>DB: ai_tool_call 기록 (본 산출물 = seen)
  end
  LLM-->>R: 제출 도구 submit_advice (zod 스키마)
  R->>DB: status verifying
  R->>V: 기술 판정은 기준선 규칙(BaselineConformance)으로 덮어씀
  R->>V: 인용 검증 (이번 요청에서 본 것만, 지금 읽을 수 있는 승인 버전만, 항목 키까지)
  V->>DB: ai_advice 저장 (통과 못 한 인용 제거)
  par A2UI 배치 (최대 20초)
    R->>L: submit_layout → 카탈로그·경로·Label·크기 검사, 실패 시 기본 배치
    L->>DB: ai_advice_surface
  and 인용 뒷받침 판정
    R->>J: 주장마다 뒷받침 확률 → "근거 약함" 표시
  end
  R->>DB: status completed, audit, 알림
  U->>API: GET /advisor/requests/{id} (폴링) → 검증된 권고 + A2UI 메시지
```

- 실패하면 `failed`(종류: timeout 등)와 감사 `advisor.failed`. 함수가 멈추면 5분 넘게 진행이 없을 때 읽는 시점에 시간 초과로 처리한다.
- 결과 반영은 사람이 한다: `POST /advisor/requests/{id}/adr-draft`(ADR 초안 만들기), `/applications`(근거로 추가). 반영 출처는 `ai_application`에 남는다.
- 초안 점검(`kind = draft_check`)은 같은 러너에서 `submit_findings`로 지적을 받고, 011에서 ADR 항목별 점수(`ai_draft_score`)를 더한다.

## 6. AI 채팅 스트리밍 (008)

ADR-0025. 질문 접수 응답 자체가 SSE다. 생성은 응답과 분리되어 연결이 끊겨도 끝까지 돌고 DB에 남는다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자 (채팅 독)
  participant W as 웹 proxy (/api rewrite)
  participant C as ChatController
  participant BG as BackgroundRunner
  participant CR as ChatRunner
  participant LLM as AdvisorModel.stream
  participant DB as PostgreSQL

  U->>W: POST /api/v1/chat/turns {conversationId?, question, context[]}
  W->>C: rewrite
  C->>C: 검사 실패는 SSE 전에 problem+json (한도 429, 진행 중 409 등)
  C->>DB: ai_chat_turn 생성 (질문 가림, 맥락 칩을 권한·전송 정책으로 다시 풂)
  C-->>U: 200 text/event-stream, event turn
  C->>BG: run(chat turn)
  BG->>CR: run(turnId, send)
  loop 생성
    LLM->>CR: 도구 호출 / 텍스트 조각
    CR->>DB: 도구 호출 기록, 답 글 400ms 또는 200자마다 덮어쓰기
    CR-->>U: event step / delta (15초마다 ping)
  end
  CR->>CR: 블록 분할 + 인용 검증 (권고와 같은 규칙)
  CR->>DB: 완료 저장 (verified_rate, removed_citations)
  CR-->>U: event answer, 스트림 종료
  opt 연결이 끊긴 경우
    U->>W: GET /api/v1/chat/turns/{id} 1초 폴링으로 이어 보기
  end
```

같은 대화에서 진행 중 질문은 하나(부분 유일 인덱스)이고, 90초 넘게 끝나지 않은 질문은 읽을 때 실패로 본다. 중단은 `POST /chat/turns/{id}/stop`.
Vercel 외부 rewrite에서 SSE 버퍼링이 없는지는 ADR-0025에 "첫 배포 때 확인"으로 남아 있다 **[확인 필요]**.

## 7. 첨부 업로드 (서명 URL)

ADR-0024. 함수 본문 제한(4.5MB) 때문에 파일은 브라우저가 저장소로 직접 올린다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 브라우저
  participant API as advisor AttachmentsService
  participant S as ObjectStorage (Supabase / local)
  participant DB as PostgreSQL

  U->>API: POST /advisor/attachments {fileName, mediaType, sizeBytes}
  API->>API: 형식·크기 한도(파일당 20MB) 확인
  API->>S: 서명 업로드 URL 발급 (키 advisor/업로더/uuid)
  API->>DB: ai_attachment (status 대기)
  API-->>U: {id, uploadUrl}
  U->>S: PUT 파일 (서명 URL)
  U->>API: POST /advisor/attachments/{id}/confirm
  API->>S: 읽기
  API->>API: 매직 바이트·크기·쪽 수·암호 검사, 텍스트 추출(pdf·office) 후 가림 개수
  API->>DB: 메타데이터만 저장 (sha256, 쪽 수, 가림 수)
  API-->>U: 확인 결과 (원본 전송 또는 가린 텍스트 전송 선택)
  U->>API: POST /advisor/requests {attachments: [{id, sendMode}]}
  Note over API: 이미지·개인정보가 있는 원본 전송은 사용자 확인 필요
  U->>API: GET /advisor/attachments/{id}/download
  API-->>U: 5분 서명 다운로드 URL (업로더·감사 권한자만)
```

개발·E2E는 파일 시스템 어댑터(HMAC 서명, 개발 전용 업로드 경로 `advisor/dev-storage`)를 쓰고, production에서 `local`을 고르면 기동이 거부된다.
요청에 연결되지 않은 업로드는 24시간 뒤 다음 업로드 때 지운다. 저장소 설정이 없으면 첨부만 막히고 텍스트 권고는 동작한다.

## 8. Cron 작업

`apps/api/vercel.json`의 `crons`에는 **하나만** 둔다(Vercel Hobby 제약): `/api/v1/internal/cron/daily`, `0 22 * * *`(매일 07:00 KST).
`DailyBatch`가 아래 일을 순서대로 돌리고, 한 일이 실패해도 다음 일은 돈다(결과에 일마다 성공·실패를 남김). 각 일의 개별 경로는 손으로 다시 돌릴 때 쓴다.

| 순서 | 개별 경로 | 처리 |
| --- | --- | --- |
| 1 | `/api/v1/internal/cron/adr-import-cleanup` | 오래된 ADR 가져오기 초안·업로드 정리 |
| 2 | `/api/v1/internal/cron/baseline-sunsets` | 퇴출 기한 지난 기준선 항목 → 해당 승인본 재검토 필요 + 할 일(항목당 한 번, `baseline_sunset_notice`) |
| 3 | `/api/v1/internal/cron/finding-deadlines` | 기한 다가온·지난 리뷰 지적 알림 |
| 4 | `/api/v1/internal/cron/compliance-deadlines` | 평가 마감·시정 조치·예외 만료 알림 |
| 5 | `/api/v1/internal/cron/tech-intel` | 기술 동향(043): 릴리스·지원 종료·취약점 + 시스템 구성의 기준선 위반(045) → 웹훅 카드 한 장 |

```mermaid
sequenceDiagram
  participant VC as Vercel Cron
  participant API as cron 컨트롤러 (@Public)
  participant M as SunsetCheck / FindingDeadlines / ComplianceDeadlines
  participant DB as PostgreSQL

  VC->>API: GET /api/v1/internal/cron/... (Authorization: Bearer CRON_SECRET)
  API->>API: assertCronAuthorized (상수 시간 비교, 비밀 없으면 모두 401)
  API->>M: run()
  M->>DB: 대상 조회 → 재검토 표시·할 일·알림, 감사
  M-->>VC: {flagged} 또는 {reminded}
```

cron 엔드포인트는 세션 대신 Bearer 비밀로만 인증하며 OpenAPI 명세에서 제외된다. 오래 걸리는 AI 작업의 정리 cron은 없다(읽을 때 시간 초과 처리).
