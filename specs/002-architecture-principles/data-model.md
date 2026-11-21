# Data Model: 아키텍처 원칙 관리

001 [data-model.md](../001-common-foundation/data-model.md)의 산출물 커널 위에 만든다. 이 문서는 커널 변경과 원칙
모듈 테이블만 적는다. 근거는 [research.md](research.md)의 P 번호다.

## 커널 변경 (artifacts 모듈)

### ArtifactDivision (신규, P1)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| artifactId | uuid | FK Artifact. PK 일부 |
| divisionId | uuid | FK Division. PK 일부 |

- 산출물마다 1행 이상이어야 한다. `COMMON`이 있으면 그 행 하나뿐이어야 한다. 이 규칙은 도메인과 DB 제약 트리거로
  확인한다.
- `Artifact.divisionId`는 지운다. 마이그레이션에서 기존 값을 `ArtifactDivision` 한 행으로 옮긴 뒤 칸을 삭제한다.
- 인덱스는 `(divisionId, artifactId)`다.
- `ArtifactResource.divisionCode`는 `divisionCodes: DivisionCode[]`로 바꾼다. 판정은 "부문 중 하나라도"로 한다
  ([contracts/kernel-changes.md](contracts/kernel-changes.md)).

### Artifact (칸 추가, P10)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| searchText | text | 최신 버전의 제목·요약·본문 평문. 영역 모듈의 변환 함수로 만든다 |
| approvedText | text, null | 승인 버전 평문 |

- 두 칸 모두 `pg_trgm` GIN 인덱스를 둔다.

### ArtifactComment (신규, P7)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| versionId | uuid | FK ArtifactVersion |
| parentId | uuid, null | 답글이면 상위 댓글. 답글의 답글은 없음(한 단계) |
| authorId | uuid | |
| body | text | 1~4,000자, 마크다운(P3 렌더러) |
| resolvedBy, resolvedAt | uuid, timestamptz, null | 최상위 댓글만 해결 가능 |
| createdAt | timestamptz | |

- 고치거나 지울 수 없다(FR-011a). UPDATE는 `resolvedBy`·`resolvedAt`만 허용하는 트리거를 둔다.
- 버전에 `approvedAt`이 있거나 상태가 `superseded`·`deprecated`이면 새 댓글과 해결 변경을 거부한다(FR-011b).
- 인덱스는 `(versionId, createdAt)`이다.

### 폐기 전파 변경

- 커널 `deprecate`도 `ArtifactVersionApproved`와 같이 하위 참조에 `needsReview`를 표시하고 담당자 할 일을
  만든다(spec FR-018). 이벤트 `artifact.deprecated` 페이로드에 `replacementCode`(선택)를 더한다.

## 원칙 모듈 (principles)

### Principle

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| artifactId | uuid | PK, FK Artifact(type = PRN) |
| catalogRank | numeric, null | 처음 승인될 때 영역 최댓값 + 1. 폐기 시 null(P8) |
| replacedByArtifactId | uuid, null | 폐기 시 지정한 대체 원칙(FR-017). 대상은 승인된 PRN, 자기 자신 불가 |

- 인덱스는 `(catalogRank)`이고, 영역 정렬은 Artifact와 조인해 한다.

### 원칙 본문 `principle@1` (ArtifactVersion.body, P2)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| statement | string | 마크다운, 0~10,000자. 검토 요청 시 1자 이상 |
| rationale | string | 같음 |
| implications | string | 같음 |
| scope | `{ kind: 'common' }` 또는 `{ kind: 'divisions', codes: DivisionCode[] }` | `codes`는 1개 이상, 중복 없음, `COMMON` 불포함 |

- `ArtifactVersion.title`은 원칙 이름이며 1~120자다. 원칙 모듈이 커널의 200자 제한을 좁힌다.
- `ArtifactVersion.summary`는 `statement` 첫 문단의 평문(최대 1000자)이며 저장 시 자동으로 채운다.
- `ArtifactDivision`은 항상 "현재 승인본 범위 ∪ 열린 초안 범위"로 유지한다. 원칙 모듈이 초안 범위 저장, 개정 초안
  생성, 승인, 폐기 때마다 커널 `setDivisions`로 다시 계산한다. 그래서 목록·검색·⌘K·단건 판정이 별도 분기 없이 초안
  범위까지 반영한다. 승인본만 보는 사용자는 승인본 범위로만 보도록 한 번 더 거른다(P1).
  - 이 규칙이 없으면 초안에서 부문을 넓혀도 새 부문 아키텍트가 초안을 못 보고, 좁혀도 빠진 부문에 계속 보인다.
  - 개정으로 범위가 전사 공통 ↔ 부문으로 바뀌어 합집합에 `COMMON`과 부문이 섞이면 `COMMON`만 남긴다. 승인본은 계속
    모두에게 보이고, 개정 초안은 전사 공통 아키텍트·작성자·참여자에게 보인다(ADR-0019의 `COMMON` 단독 규칙).
- 관련 원칙 링크는 커널 `ArtifactReference`(`relation = relates`, 대상 type = PRN)다. 자기 자신은 거부한다.

### PrincipleVersionEditor (P4)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| versionId | uuid | PK 일부 |
| userId | uuid | PK 일부 |
| firstSavedAt | timestamptz | |

- 버전 작성자(`createdBy`)도 생성 시 한 행으로 넣는다.
- 이 목록에 있는 사용자는 그 버전의 검토자 후보에서 빠진다(FR-009, FR-010).

### PrincipleReviewRequest (P5)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| versionId | uuid | FK ArtifactVersion |
| kind | enum `approve`·`deprecate` | |
| status | enum `open`·`approved`·`rejected`·`withdrawn` | |
| reason | text, null | 폐기 요청 사유(필수, 10자 이상) |
| replacementArtifactId | uuid, null | 폐기 시 대체 원칙 |
| requestedBy | uuid | |
| requestedAt, closedAt | timestamptz | |

- 버전마다 `open` 요청은 1개다(부분 고유 인덱스 `(versionId) WHERE status = 'open'`).
- `approve` 요청은 상태가 `draft`·`rejected`인 버전에만(반려 버전을 고치면 먼저 `draft`로 돌아간다), `deprecate` 요청은 현재 승인 버전에만 만든다.

### PrincipleReviewer (P5)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| requestId | uuid | PK 일부 |
| userId | uuid | PK 일부 |
| decision | enum `pending`·`approved`·`rejected` | |
| comment | text, null | 반려 사유(10자 이상 필수), 승인 의견(선택) |
| decidedAt | timestamptz, null | |
| addedBy, addedAt | | |
| removedAt | timestamptz, null | 자격 상실로 빠짐. 이미 승인한 검토자는 빠지지 않는다 |

- 승인 조건은 `removedAt`이 없는 검토자가 1명 이상이고 모두 `approved`인 것이다.
- 부문 덮개 조건: 범위가 부문들이면 각 부문마다 그 부문의 해당 영역 아키텍트인 검토자가 1명 이상 있어야 요청·추가 후
  상태가 유효하다. 자격 상실로 덮개가 깨지면 `principle_reviewer_needed` 할 일을 만든다.
- 아직 결정하지 않은(`pending`) 검토자는 요청자가 뺄 수 있다(행 삭제가 아니라 `removedAt` 기록, 감사
  `principle.reviewer_removed`). 이미 승인한 검토자는 제거할 수 없다. 제거 후에도 덮개 조건을 만족해야 한다.

## 상태 전이 (PRN)

```text
draft ──요청──▶ in_review ──전원 승인──▶ approved ──새 버전 승인──▶ superseded
  ▲ ▲             │  │                     │
  │ └────철회─────┘  └──1명 반려──▶ rejected   └──폐기 전원 승인──▶ deprecated
  │                                   │  │
  └──────────편집 시작────────────────┘  └──고치지 않고 재요청──▶ in_review
```

- `waived`는 쓰지 않는다.
- 커널 API로 PRN을 직접 전이하려 하면 원칙 `TransitionRule`이 거부한다. 원칙 모듈 내부 호출만 허용하며, 요청 컨텍스트
  표지로 구분한다.
- 한 번도 승인되지 않은 초안의 폐기는 검토 없이 그 초안을 편집할 수 있는 사람이 바로 한다.

## 감사 행위

| action | 대상 | before / after |
| --- | --- | --- |
| `principle.created` | 원칙 | after: 영역, 범위 |
| `principle.draft_edited` | 원칙 | 버전·편집자별 첫 저장만. after: citation |
| `principle.review_requested` | 원칙 | after: citation, 검토자 id 목록, 본문 해시 |
| `principle.reviewer_added` / `principle.reviewer_removed` | 원칙 | after: 사용자 id, 이유 |
| `principle.review_decided` | 원칙 | after: citation, 결정, 의견·사유 |
| `principle.review_withdrawn` | 원칙 | after: citation |
| `principle.deprecation_requested` | 원칙 | after: 사유, 대체 원칙 |
| `principle.catalog_moved` | 원칙 | before/after: 이전·다음 이웃 code |
| `principle.exported` | 반출 | after: 반출 번호, 범위(부문·영역·citation 목록) |
| `artifact.comment_added` / `artifact.comment_resolved` / `artifact.comment_reopened` | 원칙 | after: 댓글 id |

커널의 `artifact.transitioned`·`artifact.metadata_changed`는 001 그대로 남는다.

## 관계 요약

```text
Artifact(PRN) 1─1 Principle
Artifact 1─* ArtifactDivision *─1 Division
ArtifactVersion 1─* PrincipleVersionEditor
ArtifactVersion 1─* PrincipleReviewRequest 1─* PrincipleReviewer
ArtifactVersion 1─* ArtifactComment (답글 1단계)
ArtifactVersion 1─* ArtifactReference(relates) ─▶ Artifact(PRN)
```
