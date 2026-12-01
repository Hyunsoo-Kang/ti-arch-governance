# Implementation Plan: AI 아키텍처 추천·검증 (AI Architecture Advisor)

**Branch**: `007-ai-architecture-advisor` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/007-ai-architecture-advisor/spec.md`

## Summary

헌장 VII의 AI 기능을 처음 만든다. 사용자가 RFP·요구사항(텍스트, PDF·Word·PowerPoint·이미지)을 넣으면 **에이전트**가 읽기 전용 조회 도구로
승인된 원칙·기준선·ADR·리뷰·평가를 스스로 찾아, 모든 주장에 근거 인용이 붙은 권고를 낸다. 리뷰·ADR 초안의 AI 점검과, 권고를 사람이 확인해
ADR 초안·근거로 옮기는 흐름을 둔다. 함께 **프로젝트**를 기준 데이터로 도입해 ADR·리뷰를 부문·프로젝트로 묶고 근거 우선순위에 쓴다.

- 범위 확인 → 조사 → 제출 도구로 끝나는 2단계 에이전트(research R2). 부문·프로젝트를 비우면 에이전트가 추정하고 사람이 확인한다.
- 인용은 시스템이 결정적으로 검증한다: 이번 요청에서 도구가 돌려준 것만, 요청자가 읽을 수 있는 승인 버전만, 항목 키까지(R5).
- 기술 권고의 금지·퇴출 예정은 기준선 규칙(004 `BaselineConformance`)이 정하고 AI 의견과 구분한다(FR-003).
- 외부 전송은 요청자 권한 범위 + 부문별 전송 정책. 요구사항 개인정보는 보내기 전에 가린다. 모든 호출·도구 호출을 기록한다.
- 비동기 실행(202 + `waitUntil`, DB 진행 기록, 폴링)으로 서버리스 제약을 지킨다(R3).

기술적으로 하는 일은 다음과 같다.

- `advisor` 모듈을 새로 둔다(BC 하나, 4계층). AI 제공자·객체 스토리지·백그라운드 실행은 포트 + 어댑터(헌장 방법론 "외부 연계 Hexagonal").
- `taxonomy`에 프로젝트, 커널 `artifact.project_id`·목록 필터·항목 인용 파서, decisions에 공개 `AdrDrafts`([contracts/kernel-changes.md](contracts/kernel-changes.md)).
- 새 ADR 2개: ADR-0023(AI 제공자·에이전트 실행), ADR-0024(객체 스토리지).

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`), Node.js 22 LTS (001~006과 같음)

**Primary Dependencies**: 001~006에 더해 다음을 쓴다(정확한 버전은 구현 시 고정).

- `ai`(Vercel AI SDK) + `@ai-sdk/anthropic`, `@ai-sdk/google`: 제공자 추상화·도구 호출·파일 파트(R1)
- `@vercel/functions`: `waitUntil`(R3)
- `unpdf`: PDF 텍스트 추출(가림 검사), `fflate`: PPTX·DOCX zip 해제, `fast-xml-parser`: 슬라이드·단락 XML(R7)
- 스토리지 SDK는 쓰지 않는다(Supabase Storage REST를 `fetch`로, R4)

**Storage**: PostgreSQL(Supabase 도쿄). 마이그레이션 0025부터.

1. `0025_projects`: `project`, `project_system`, `artifact.project_id`
2. `0026_advisor`: `ai_request`, `ai_attachment`, `ai_tool_call`, `ai_advice`, `ai_draft_finding`, `ai_application`, `ai_settings`, `ai_division_policy`

객체: Supabase Storage 비공개 버킷 `advisor-attachments`(개발·E2E는 로컬 파일 어댑터).

**Testing**:

- Vitest 단위: 가림(R8), 항목 인용 파싱·검증 판정, 확인률·`grounded`, 범위 우선순위, 하루 한도(KST), 중복 해시, PPTX·DOCX 추출(작은 고정 파일),
  `advice@1`·findings 스키마, 기술 판정 후처리(conflict), 프로젝트 코드·부문 규칙
- Testcontainers 통합(실제 PostgreSQL + 각본 모델 R14): quickstart 표의 12개 시나리오 + 002~006 검토·목록 회귀
- Playwright + axe E2E(각본 모델): 요구사항 → 범위 확인 → 권고(인용 열기) → ADR 초안 만들기; 리뷰 초안 AI 점검 → 근거 추가; 영업 결과만;
  관리자 전송 끔·기능 끔; 프로젝트 등록 → ADR 작성에서 선택 → 목록 필터
- 실제 Claude: `advisor:smoke` 스크립트(수동, 키 있을 때)

**Target Platform**: Vercel Pro(`hnd1`), Supabase 도쿄. api 함수 `maxDuration` 300초(Fluid compute). Cron 추가 없음.

**Project Type**: 웹 애플리케이션(001 모노레포에 모듈·화면 추가)

**Performance Goals**:

- 권고 2분 이내(요구사항 1만 자 또는 슬라이드 30장, SC-001): 도구 호출 30회·120초 한도, 도구 결과 20건·12KB 제한
- 진행 조회 응답 p95 300ms(폴링 2초 간격)
- 30슬라이드 PPTX 추출 3초 이내
- 프로젝트 필터가 더해진 ADR·리뷰 목록은 기존 목표(2초) 유지(인덱스 `artifact_project_idx`)

**Constraints**:

- AI는 데이터를 바꾸지 못한다. 도구는 읽기 전용, 반영은 기존 저장 API + 사람 확인(헌장 VII, FR-019).
- 권한·가림은 다시 구현하지 않고 기존 공개 쿼리를 요청자 `Subject`로 부른다(R6). 001 FR-014 역할표는 넓히지 않는다.
- 요구사항·초안·파일 내용은 감사 로그에 복사하지 않는다(FR-013). 제공자 키는 환경 변수만.
- 커널과 다른 모듈은 공개 API로만 쓴다(ADR-0004): `ListArtifactsQuery`, 영역별 조회, `BaselineConformance`, `ProjectService`, `AdrDrafts`,
  `AuditRecorder`, `InboxService`.
- feature 간 import 금지: ADR·리뷰 편집기의 AI 점검 패널은 app 계층에서 slot으로 끼운다.

**Scale/Scope**:

- 규모: 하루 요청 수백 건(사용자당 20회), 요청당 도구 호출 ≤ 30, 첨부 ≤ 5개·20MB·100쪽, 프로젝트 수백 개
- 화면
  - AI 조언: 새 권고(입력·첨부·범위), 진행·범위 확인, 권고 결과(다섯 구역·인용 칩·자료 쪽·확인률·평가·다시 생성·초안 만들기), 내 권고 목록
  - ADR·리뷰 편집기: 프로젝트 선택, AI 점검 패널(지적·근거 추가·무시, 마지막 점검)
  - 프로젝트: 목록·상세(ADR·리뷰·평가 모음)·등록/수정
  - 관리: AI 설정(제공자·모델·한도·부문 전송), AI 현황(지표), 감사 → 조사 기록

## Constitution Check

*GATE: Phase 0 전 통과. Phase 1 설계 후 재확인 완료.*

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 권고는 요청 시점 근거 버전으로 고정 저장, 재생성은 새 요청(FR-004). 모든 인용은 `CODE@vN`+항목 키. 반영은 출처 행 + 감사(FR-019). 프로젝트 변경 감사 |
| II 보안·접근 통제 | 통과 | 도구가 요청자 권한으로 기존 쿼리 사용, 영업 Progress 재사용(R6). 인용 재검증·미조회 인용 제거(R5). 부문 전송 정책·개인정보 가림(R8). 첨부 원본은 업로더·감사자만, 서명 URL 5분. 요청자 권한 회수 시 열람 불가 |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml), [contracts/agent-tools.md](contracts/agent-tools.md). 문제 유형 `ai-disabled`·`ai-quota-exceeded`·`ai-unavailable`·`attachment-rejected`·`scope-required`. 생성 클라이언트 |
| IV 테스트 규율 | 통과 | 결정적 부분(가림·인용 검증·한도·추출·스키마) 단위. 각본 모델로 에이전트 루프 전체를 실제 PostgreSQL에서 통합(인가 실패·영업 가림 포함). E2E + axe. 실제 모델 품질은 스모크·시범 지표(SC-006~008) |
| V 단순성 | 통과 | 새 저장소 없음(한도·중복·지표는 DB 조회). 멀티 에이전트·벡터 검색 없음(기존 trigram 검색). 스토리지 SDK 없음. 정리 cron 없음(읽을 때 시간 초과). 프로젝트는 커널 열 하나 |
| VI 한국어·접근성 | 통과 | `ko.json` `advisor`·`projects` 네임스페이스. 확신도·근거 없음·제외·충돌은 글자로도. 진행 상태 `aria-live`. axe 라이트·다크 |
| VII AI 준비성·AI 원칙 | 통과 | 제공자 추상화(AI SDK, R1)·zod 구조화 출력(제출 도구, R2). 권고에 근거 인용 필수·사람 승인 반영. 전송은 RBAC·정책 따름, 호출 감사(R12) |
| 서버리스 제약 | 통과 | 상태 없는 요청. 202 + `waitUntil`(상주 워커 아님), 진행은 DB(R3). 파일은 브라우저 → 스토리지 직접(4.5MB 제한, R4) |
| 낙관적 락 | 통과 | AI 설정·프로젝트 `If-Match`. 근거 추가는 기존 초안 API(If-Match) 경유 |
| 설계 방법론 | 통과 | `advisor` = BC 4계층. AI·스토리지·실행기는 포트/어댑터. 모듈 간 공개 서비스만 |
| 기술 결정 기록 | 통과 | ADR-0023(AI 제공자·에이전트 실행), ADR-0024(객체 스토리지) 작성. 프로젝트는 kernel-changes 기록 |

## Project Structure

### Documentation (this feature)

```text
specs/007-ai-architecture-advisor/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── openapi.yaml
│   ├── agent-tools.md
│   └── kernel-changes.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
docs/adr/0023-ai-provider-and-agent-execution.md
docs/adr/0024-object-storage.md

apps/api/
├── prisma/schema/
│   ├── taxonomy.prisma             # Project·ProjectSystem
│   ├── artifacts.prisma            # Artifact.projectId
│   └── advisor.prisma              # AiRequest·AiAttachment·AiToolCall·AiAdvice·AiDraftFinding·AiApplication·AiSettings·AiDivisionPolicy
├── prisma/migrations/0025_projects, 0026_advisor
├── src/shared/authz/               # project.manage, ai.manage
├── src/modules/artifacts/          # projectId 규칙·필터·응답, parseItemCitation, 이력 출처 줄
├── src/modules/taxonomy/           # ProjectService·컨트롤러·병합 처리
├── src/modules/decisions/          # AdrDrafts 공개 서비스
└── src/modules/advisor/
    ├── domain/                     # advice@1·findings 스키마(zod), redaction, item-citation 판정, request 상태 전이, scope 우선순위,
    │                               # quota(KST), input-hash
    ├── application/                # ports(AdvisorModel·ObjectStorage·BackgroundRunner), request.service(생성·중복·한도·범위 확인·재생성),
    │                               # agent.runner(2단계 루프·한도·제출 검증), citation-verifier, technology-review(FR-003 후처리),
    │                               # attachments(발급·확인·추출), applications(출처·ADR 초안), queries(상세·이력·조사 기록·초안 마지막 점검),
    │                               # settings, metrics, transfer-policy
    ├── infrastructure/             # ai-sdk-model(anthropic·google·대체), scripted-model, tools/*(agent-tools.md), prompts/*.md,
    │                               # supabase-storage·local-storage, vercel-runner·inline-runner, extractors(pdf·pptx·docx), Prisma 저장소
    └── presentation/               # advisor·attachments·admin-ai 컨트롤러, DTO
apps/api/test/integration/advisor.int.spec.ts, projects.int.spec.ts
apps/api/test/fixtures/advisor/     # 작은 PPTX·DOCX·PDF·각본
apps/api/scripts/seed-projects.ts, advisor-smoke.ts
apps/api/vercel.json                # functions maxDuration

apps/web/src/
├── app/(shell)/advisor/
│   ├── page.tsx                    # 내 권고 목록
│   ├── new/page.tsx                # 새 권고(입력·첨부·범위)
│   └── [id]/page.tsx               # 진행·범위 확인·결과
├── app/(shell)/projects/page.tsx, [id]/page.tsx
├── app/(shell)/admin/ai/page.tsx   # 설정·현황 탭
├── app/(shell)/adrs/.../edit, reviews/.../edit  # aiCheck slot 연결
├── features/advisor/               # 요구사항 입력(글자 수), 첨부 올리기(서명 URL·확인·그림 확인 대화상자), 범위 확인 카드,
│                                   # 진행 화면(조사 그래픽), 권고 결과(구역·주장·인용 칩·자료 쪽·확인률 다이얼), ADR 초안 미리보기,
│                                   # AI 점검 패널, 평가, 이력 표, 설정·지표
├── features/projects/              # 목록·상세·폼, 프로젝트 선택 드롭다운(SpringDropdown)
└── messages/ko.json                # advisor·projects 네임스페이스
apps/web/e2e/advisor.spec.ts, projects.spec.ts
```

**Structure Decision**: 001~006 구조에 `advisor` 모듈·화면과 프로젝트를 더한다.

- 사이드바에 "AI 조언" 그룹(새 권고·내 권고)과 관리 아래 "프로젝트"·"AI 설정"을 더한다.
- 화면은 기존 디자인 표준을 따른다: 이미지 헤더, 한 줄 툴바, 공통 드롭다운·스프링 체크박스, 번호 페이지네이션, 투명 표, 로딩 가이드.
- 그래픽은 사용자 취향(움직임 있는 그래픽, 카드 격자 지양)을 따른다.
  - 진행 화면: 에이전트가 살펴보는 산출물이 궤도에 하나씩 떠오르는 조사 그래픽(도구 호출 수에 맞춰)
  - 결과 머리: 근거 확인률 원형 다이얼, 구역은 편집형 타이포그래피의 번호 목록(카드 격자 아님)
  - 인용 칩을 누르면 오른쪽 서랍에 그 버전·항목을 미리 보여 준다

## 구현 순서

스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward로 병합한다. 운영 마이그레이션이 필요한 단계는 운영 DB 적용을 확인한 뒤에만 `main`에 push한다.

1. Foundational
   - ADR-0023·0024
   - 마이그레이션 0025·0026, 정책 동작 2개
   - 프로젝트(taxonomy·커널 열·필터·응답·ADR·리뷰 작성 화면 선택) + 002~006 회귀
   - 포트 3개와 어댑터(각본 모델·로컬 스토리지·인라인 실행기 먼저), AI 설정 기본 행
2. US1 + US2 권고와 근거 검증(P1): 요청 생성·한도·중복, 2단계 에이전트·도구, 제출 검증, 인용 검증, 기술 판정 후처리, 결과 화면·폴링·범위 확인
3. US3 전송 통제(P1): 가림, 부문 정책, 감사·조사 기록, 영업 시나리오
4. 첨부(US1-2): 서명 업로드·확인·추출·그림 확인·파일 파트·자료 쪽 표시, Supabase 어댑터
5. 실제 제공자: AI SDK 어댑터(Claude 기본, Gemini 대체), `waitUntil` 실행기, `maxDuration`, 스모크
6. US4 초안 점검(P2): 초안 입력·시스템 사실, findings, 패널·근거 추가·무시·마지막 점검
7. US5 공식 기록 반영(P2): `AdrDrafts`, 미리보기·만들기, 출처 행·이력 표시
8. US6 이력·품질(P2): 내 권고 목록, 평가, 지표
9. US7 운영 설정(P3): 설정 화면(제공자·모델·한도·부문), 기능 끔·대체 제공자
10. Polish: 시연 seed(프로젝트), 접근성, 문구, quickstart 성능 기록, 홈 화면 "AI 조언" 진입점, 운영 환경 변수·버킷

## Complexity Tracking

| 추가 복잡도 | 필요한 이유 | 더 단순한 대안을 버린 이유 |
| --- | --- | --- |
| 에이전트(도구 호출 루프) | clarify 결정: AI가 근거를 스스로 찾고 부문·프로젝트를 추정 | 미리 골라 한 번에 보내기는 사용자가 기각. 대신 도구를 읽기 전용·요청자 권한으로 묶고 검증을 시스템이 함 |
| 비동기 실행(202 + `waitUntil`) + 진행 기록 | 2분 작업을 요청 타임아웃 밖으로(SC-001·FR-027) | 동기 요청은 rewrite 타임아웃·화면 이탈 시 중단. Vercel Workflow는 새 인프라라 실패율 문제 시 ADR로 재검토 |
| 객체 스토리지 + 첨부 추출기 3종 | 파일·멀티모달 입력(clarify 결정), 헌장 직접 업로드 | 텍스트만 받기는 사용자가 기각. LibreOffice 렌더는 서버리스 불가, 외부 변환은 RFP 제3자 전송 |
| 인용 항목 키 검증(영역별 항목 열거) | SC-002 100%: 없는 `#n`·`C-n`까지 막기 | 코드@버전만 검사하면 지어낸 항목 번호가 링크로 노출 |
| 커널 `artifact.project_id` | 프로젝트 기준 목록·근거 우선순위(clarify 결정) | 버전 본문에 두면 목록 필터가 본문 구조에 묶임, 다대다는 0..1 요건에 과함 |
| 각본 모델 어댑터 | 에이전트 루프를 결정적으로 통합·E2E 테스트(헌장 IV) | 실제 모델 호출 테스트는 확률적·유료·키 필요 |
