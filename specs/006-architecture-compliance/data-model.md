# Data Model: 아키텍처 컴플라이언스 평가

다음은 그대로 쓰고, 아래 항목만 더한다.

- 001 커널: 산출물·버전·참조·댓글·감사
- 003·004의 분류: 기술·시스템
- 검토 공통 모듈(단계 결재)
- 할 일·알림
- 005의 리뷰(공개 서비스로만)

## 커널·정책 변경 (artifacts, shared/authz, reviews)

- `ReferenceRelation`에 `evidence`를 더한다(C7).
- 정책 `canRead`: `type ∈ {REV, CMP}`이면, 그 부문에서 영업 역할만 가진 사용자는 거부한다(C15).
- 일반 산출물 API에서 `type = CMP` 생성을 차단한다.
- 검토 공통:
  - `ReviewProfile.approvedStatus?`: `approved` 또는 `waived`.
  - `excludedReviewers?`
  - 검토 전이 `in_review → waived` 허용(C10)
- 자세한 내용은 [contracts/kernel-changes.md](contracts/kernel-changes.md)에 있다.

## 컴플라이언스 모듈 (compliance)

### ComplianceTemplate (C1)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| name | varchar(60) | 고유(대소문자 무시) |
| description | varchar(500), null | |
| active | boolean | 사용 중지 시 새 회차·수시 평가 불가 |
| nextItemNo | int | 항목 번호 K-n, 1부터, 줄지 않음 |

감사 대상은 `cmp_template.created`, `updated`, `deactivated`다. 삭제하지 않는다.

### ComplianceTemplateVersion

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| templateId | uuid | FK |
| versionNo | int | (templateId, versionNo) 고유. 최대값 = 현재 |
| items | jsonb | 1~50개(아래 항목 모양) |
| passThreshold | int | 천분율, 기본 900, 500~1000 |
| createdBy, createdAt | | 감사 `cmp_template.published` |

평가표 항목 하나의 모양은 다음과 같다.

```text
{
  no,
  question(≤500),
  guide?(≤1000),
  required,
  evidenceRequired,
  area: AA|TA|DA|null,
  grounds[{ code, versionNo, itemNo? }]
}
```

- 근거는 저장 시점의 승인(approved·waived) 버전만 받는다.
- 원칙(PRN)은 `itemNo`가 없고, 기준선(BSL)은 `itemNo`가 선택이다.

### ComplianceApprovalLineVersion

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| templateId | uuid | FK |
| versionNo | int | (templateId, versionNo) 고유 |
| stages | jsonb | `[{ order, name(≤40), area: AA·TA·DA·null }]`, 1~5개, order 1..n |

### ComplianceCampaign (C16)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| name | varchar(60) | `lower(name)` 고유 |
| dueOn | date | KST 날짜 |
| templateId | uuid | FK, 사용 중 평가표 |
| templateVersionId | uuid, null | 시작 시 고정 |
| lineVersionId | uuid, null | 시작 시 고정 |
| divisionCodes | text[] | 1개 이상. 아키텍트가 만들면 자기 부문만 |
| status | enum draft·open·closed | |
| createdBy, createdAt, startedAt, closedAt | | 감사 `cmp_campaign.created`, `updated`, `started`, `target_added`, `closed` |

### ComplianceCampaignTarget

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| campaignId | uuid | PK(campaignId, systemId) |
| systemId | uuid | 회차 대상 부문 소속, 사용 중 시스템 |
| assessorId | uuid | 그 시스템 부문 아키텍트 |
| selfCheckerId | uuid, null | 그 부문 수행팀 |

### ComplianceAssessment (커널 Artifact type = CMP의 영역 행, C3)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| artifactId | uuid | PK, FK Artifact |
| systemId | uuid | FK System(생성 시점 ID, 조회 시 resolve) |
| campaignId | uuid, null | null = 수시 |
| templateId | uuid | FK |
| assessorId | uuid | 시스템 부문 아키텍트. 같은 부문 아키텍트·관리자가 바꿈 |
| selfCheckerId | uuid, null | |
| nextActionNo | int | 1부터 |
| dueRemindedAt | timestamptz, null | 마감 7일 전 알림 1회 |
| discardedAt | timestamptz, null | 미승인 폐기 |

- 고유: (campaignId, systemId) WHERE campaignId IS NOT NULL AND discardedAt IS NULL.
- 인덱스: (systemId), (campaignId), (assessorId), (selfCheckerId).
- 커널 부문은 시스템 소속 부문 1개다. 커널 영역은 없다(결재 자격은 단계 요건).

### ComplianceVersion (C4)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| versionId | uuid | PK, FK ArtifactVersion |
| templateVersionId | uuid | 고정 |
| lineVersionId | uuid | 고정 |
| selfSubmittedAt | timestamptz, null | 제출 상태. 보완 요청 시 null |
| selfSubmittedBy | uuid, null | 제출한 사람 |
| selfByArchitect | boolean | 자가 점검 담당이 없어 평가 담당이 작성 |
| rate | int, null | 천분율. 승인 시 저장 |
| grade | enum compliant·partial·noncompliant, null | 승인 시 저장 |
| counts | jsonb, null | `{ compliant, noncompliant, exception, na, total }` |
| approvedAt | timestamptz, null | |

### 평가 버전 본문 `cmp@1` (커널 `ArtifactVersion.body`, C2)

```text
{
  schema: 'cmp@1',
  technologies: [{ technologyId, source: 'adr'|'review'|'manual', from?: citation }](≤60),
  removedTechnologies: [{ technologyId, reason(5~500) }],
  baselineItems: [{ no, technologyId, citation, level: 'prohibited'|'sunset', versionLabel, division,
                    adrCandidate?: citation }],
  items: [{
    key: 'K-n' | 'B-n',
    self: { answer: 'met'|'unmet'|'na'|null, note(≤2,000), links: [{ name(≤80), url }](≤5),
            citations: CitationRef[](≤5) },
    judgment: { value: 'compliant'|'noncompliant'|'exception'|'na'|null, note(≤2,000),
                citations: CitationRef[](≤5) },
    exception: null | { kind: 'adr', adr: citation }
                    | { kind: 'own', reason(10~2,000), expiresOn: date },
    prefill?: { from: citation, expired: boolean }
  }]
}
CitationRef = { code, versionNo, target: 'version'|'checklist'|'finding', no? }
```

- `items`의 K 키 집합은 고정된 평가표 버전 항목 번호 집합과 같다. B 키 집합은 `baselineItems`와 같다. 저장할 때 서버가 맞춘다.
- 인용(`citations`, ADR형 `exception`)은 저장할 때 커널 `evidence` 참조와 `ComplianceCitation`으로 동기화한다.
- 근거(평가표 항목 근거 + `baselineItems`의 인용)는 커널 `grounds` 참조와 `ComplianceGroundItem`으로 동기화한다(C6).
- 제목은 커널 `title`(≤120)이다. 기본값은 "시스템 · 회차", 수시 평가는 "시스템 · 수시 YYYY-MM-DD"다.

### ComplianceGroundItem (C6)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| versionId | uuid | PK(versionId, referenceId, itemNo) |
| referenceId | uuid | FK ArtifactReference(relation grounds, 기준선), Cascade |
| itemNo | int | 기준선 항목 번호 |

### ComplianceCitation (C7)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| versionId | uuid | FK ArtifactVersion |
| referenceId | uuid | FK ArtifactReference(relation evidence), Cascade |
| itemKey | varchar(8) | `K-n`·`B-n` |
| part | enum self·judgment·exception | |
| target | enum version·checklist·finding | ADR은 version |
| targetNo | int, null | 체크리스트 항목·지적사항 번호 |

고유 키는 (versionId, referenceId, itemKey, part, target, targetNo)다.

### ComplianceJudgment (승인 시 조회용 행, C12)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| versionId, itemKey | | PK |
| value | enum compliant·noncompliant·exception·na | |
| required | boolean | B-n은 항상 true |

### ComplianceJudgmentGround (승인 시 조회용 행, C12)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| versionId, itemKey | | PK 일부 |
| groundArtifactId | uuid | PK 일부, 근거 원칙·기준선 |
| groundVersionNo | int | PK 일부 |
| groundItemNo | int | PK 일부, 기준선 항목 번호(원칙은 0) |

인덱스는 judgment(value), judgment_ground(groundArtifactId, groundItemNo)다.

### ComplianceException (C13)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| assessmentId | uuid | FK |
| versionId | uuid | 승인 버전 |
| itemKey | varchar(8) | |
| groundKey | varchar(80) | 다음 평가 미리 채우기 키. K: `K-n`, B: `{technologyId}:{BSL code}#{itemNo}` |
| kind | enum adr·own | |
| adrArtifactId, adrVersionNo | null | kind = adr |
| reason | text, null | kind = own |
| expiresOn | date, null | kind = own. 승인일 + 12개월 이내 |
| expiringNotifiedAt | timestamptz, null | 만료 30일 전 알림 1회(cron 멱등) |
| expiredAt | timestamptz, null | 만료일 할 일 1회(cron 멱등) |

인덱스는 (assessmentId), (expiresOn)이다.

### ComplianceAction (C14)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| assessmentId | uuid | FK |
| no | int | (assessmentId, no) 고유, `A-{no}` |
| title | varchar(120) | |
| body | text | ≤5,000 |
| itemKeys | text[] | 1개 이상. 만들 때 그 버전에서 미준수인 항목 |
| assigneeId | uuid | 평가를 볼 수 있는 수행팀·아키텍트 |
| dueOn | date | 필수 |
| status | enum open·resolved·closed | |
| remindedAt | timestamptz, null | 기한 3일 전 알림 1회(cron 멱등) |
| overdueAt | timestamptz, null | 기한 지남 할 일 1회(cron 멱등) |
| createdBy, createdAt, updatedAt | | |

인덱스는 (assessmentId, status), (assigneeId, status), (status, dueOn)이다.

### ComplianceActionEvent

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| actionId | uuid | FK |
| kind | enum created·updated·resolved·closed·reopened·reassigned | |
| actorId | uuid | |
| note | varchar(2000), null | resolved(≥10자)·reopened(사유 필수) |
| links | jsonb | 조치 증빙 링크 ≤5 |
| at | timestamptz | |

## 상태 전이

### 회차

```text
draft ──시작(대상 ≥1, 사용 중 평가표)──▶ open ──종료(관리자)──▶ closed
open ──대상 추가──▶ open (추가 대상만 평가 생성)
```

### 평가 버전 (커널 상태 + 검토 공통 단계 결재)

```text
draft(자가 점검) ──제출(필수 응답)──▶ draft(판정)        [ComplianceVersion.selfSubmittedAt]
draft(판정) ──보완 요청(사유)──▶ draft(자가 점검)
draft(판정) ──결재 요청(사전 검사·단계 결재자·예외 결재자 요건)──▶ in_review
in_review ──현재 단계 승인(마지막 아님)──▶ in_review(다음 단계)
in_review ──마지막 단계 승인(재검사 통과)──▶ approved | waived(예외 승인 항목 ≥1)
in_review ──어느 단계 반려──▶ rejected ──보완·재요청──▶ in_review(1단계부터)
in_review ──철회──▶ draft
approved|waived ──재평가(revise)──▶ 새 버전 draft … 승인 시 직전 승인본 → superseded
draft|rejected (승인 이력 없음) ──폐기(사유)──▶ deprecated (discardedAt)
```

### 시정 조치

```text
open ──조치 담당자: 조치 내용(≥10자)──▶ resolved
resolved ──평가 담당·결재자: 종결──▶ closed
resolved|closed ──평가 담당·결재자: 다시 열기(사유)──▶ open
```

## 검증 규칙 요약

| 규칙 | 위치 | 문제 유형 |
| --- | --- | --- |
| (회차, 시스템)당 평가 1건 | 회차 시작·대상 추가 | 건너뜀 + 응답 `skipped[{systemId, code}]` |
| 사용 중지 평가표·시스템, 종료 회차 | 생성 | 422 `validation` |
| 미충족·해당 없음 설명 필수, 증빙 필요 + 충족 → 증빙 ≥1 | 자가 점검 저장·제출 | 422 `validation`(`data.items`) |
| 필수 미응답이 남은 제출 | 제출 | 422 `not-ready`(`data.problems`) |
| 제출 후 자가 점검 수정 | 자가 점검 저장 | 409 `self-check-locked` |
| 제출 전 판정 | 판정 저장 | 409 `self-check-pending` |
| 미준수·예외·해당 없음 판정 의견 <10자 | 판정 저장 | 422 `validation` |
| 예외 승인인데 ADR 인용·자체 예외 없음, 만료일 > 승인일+12개월 | 판정 저장·사전 검사 | 422 `validation` |
| 사전 검사(FR-027) | 결재 요청 | 422 `not-ready`(`data.problems`, `data.warnings`) |
| 예외 근거 결재자 요건 | 결재 요청·승인 | 422 `reviewer-requirements-unmet`(기존) |
| 단계 결재자 미지정·자격 없음·자가 점검 담당 | 결재 요청 | 422 `stage-unfilled`·`stage-reviewer-invalid` |
| 현재 단계 아님 | 결정 | 409 `not-your-turn` |
| 승인 직전 새 어긋남·대체 근거 | 마지막 승인 | 409 `assessment-stale` + 평가 담당 할 일 |
| 근거·인용 중 대체·폐기 버전 | 결재 요청·승인 | 422 `grounds-retired`(`data.citations`) |
| 시정 조치 관련 항목이 미준수 아님, 담당자가 평가 못 봄 | 시정 조치 | 422 `validation` |
| 영업의 CMP 일반 API, 결재 요청 전 평가 | 정책·조회 | 403 / 404 |
