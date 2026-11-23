# Data Model: 아키텍처 결정 기록 관리

001 커널(산출물·버전·참조·댓글·감사)과 003의 분류(기술·기술 관계)·검토 공통 모듈을 그대로 쓰고, 아래만 더한다.

## 커널 변경 (artifacts 모듈)

### 커널 명령 추가 (D5)

- `ArtifactKernel.transferOwner(actor, code, newOwnerId)`: 담당자를 바꾼다. 호출 모듈이 자격을 판정한 뒤 부른다. 감사
  `artifact.owner_transferred`(이전·새 담당자).

### 정책 표 (D5)

- `writable.delivery`에 `ADR`을 더한다(001 FR-014 수행팀 칸 "ADR 제안"). 검토 요청 제한은 ADR 모듈이 한다.

### 일반 산출물 API (D15)

- `POST /artifacts`로 `type = ADR`을 만들 수 없다(BSL과 같음).

## 검토 공통 모듈 (reviews, D9)

- `ReviewProfile.reviewerRequirements?(version) → Promise<ReviewerRequirement[]>`
  - `ReviewerRequirement = { key, label, satisfiedBy(reviewer: Subject) → boolean }`
  - 검토 요청·검토자 추가·제외·승인 직전에 모든 요건이 제외되지 않은 검토자로 충족되어야 한다. 아니면 422 `reviewer-requirement`
    (`data.requirements`: 충족 안 된 요건 라벨).
  - 원칙·기준선 프로필은 정의하지 않는다(동작 변화 없음).

## 분류 모듈 (taxonomy)

### System (신규, D10)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| name | varchar(80) | 표시 이름 |
| normalizedName | varchar(80) | 소문자·공백·하이픈·점 제거. 고유 |
| aliases | text[] | 최대 10개, 각 60자 |
| normalizedAliases | text[] | GIN. 다른 시스템의 이름·별칭과 겹칠 수 없음 |
| divisionId | uuid | FK Division(전사 공통 포함) |
| active | boolean | 기본 true |
| mergedIntoId | uuid, null | 병합 시 남는 시스템(체인 없음) |
| createdBy | uuid | |
| createdAt, updatedAt | timestamptz | |

- 해석 `resolve(id) = mergedIntoId ?? id`. 지우지 않는다.
- 감사: `system.created`, `system.updated`, `system.merged`.

## 결정 모듈 (decisions)

### Adr (신규)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| artifactId | uuid | PK, FK Artifact(type = ADR) |
| architectArea | enum ArchitectArea | 주 영역(D4). 편집·검토 자격 판정 |
| nextOptionNo | int | 다음 대안 번호, 1부터, 줄지 않음(D3) |
| supersededByArtifactId | uuid, null | 대체한 ADR(D7). 대상은 승인된 ADR, 자기 자신 불가 |

### ADR 버전 본문 `adr@1` (커널 `ArtifactVersion.body`, D2)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| context | string | 마크다운, 0~10,000자. 검토 요청 시 필수 |
| drivers | string[] | 0~20개, 각 1~500자 |
| options | Option[] | 0~10개. 배열 순서 = 표시 순서. 검토 요청 시 2개 이상 |
| decision | { optionNo, rationale } \| null | `optionNo`는 options 안의 번호. `rationale` 마크다운 0~10,000자. 검토 요청 시 필수(이유 비어도 됨, 경고) |
| consequences | { positive: string[], negative: string[], risks: string[] } | 각 0~20개, 각 1~500자 |
| technologyIds | uuid[] | 0~30개, Technology(저장 시 `resolve`), 중복 없음 |
| systemIds | uuid[] | 0~10개, System(저장 시 `resolve`), 중복 없음 |
| exception | { reason, conflicts[] } \| null | 어긋남이 있을 때만. `reason` 10~2,000자. `conflicts`는 검토 요청 시점의 검사 결과 스냅숏 |

Option:

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| no | int | 서버 발급. 버전 안에서 고유 |
| name | string | 1~120자 |
| description | string | 마크다운, 0~5,000자 |
| pros, cons | string[] | 각 0~20개, 각 1~500자 |

Conflict(스냅숏):

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| technologyId | uuid | |
| citation | string | `BSL-TA-0003@v2 #7` |
| level | enum | `prohibited` 또는 `sunset`(기한 지남) |
| versionLabel | string | 기준선 항목 버전 범위 표시 |
| division | DivisionCode | 판정한 부문 |

- `title` = 제목(1~120자), `summary` = 결정 대안 이름 + 이유 첫 문단 평문(최대 1000자).
- 적용 범위는 커널 부문(전사 공통 또는 사업부문 1개 이상), 근거·대체는 커널 참조다.
- 개정 초안(직전 승인본 있음)에서는 `decision.optionNo`와 그 대안의 `name`을 바꿀 수 없다(D13, 422 `decision-locked`).

### AdrGroundItem (신규, D6)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| versionId | uuid | FK ArtifactVersion. PK 일부 |
| referenceId | uuid | FK ArtifactReference(relation = grounds, 대상 BSL). PK 일부 |
| itemNo | int | PK 일부. 대상 기준선 버전의 자기 항목 번호(상속 항목이면 실제 보유 기준선으로 참조) |

### AdrTechnology, AdrSystem (신규, 조회용 행, D11)

| 테이블 | 필드 |
| --- | --- |
| adr_technology | versionId(PK 일부), technologyId(PK 일부, FK Technology) |
| adr_system | versionId(PK 일부), systemId(PK 일부, FK System) |

- 본문 저장 때 같은 트랜잭션에서 지우고 다시 쓴다. 승인 이후 바뀌지 않는다. 인덱스: `(technologyId)`, `(systemId)`.

## 참조 관계 사용

| 관계 | 출발 | 대상 | 의미 |
| --- | --- | --- | --- |
| grounds | ADR 버전 | PRN 버전 / BSL 버전 | 근거. BSL이면 `AdrGroundItem`으로 항목 번호 |
| supersedes | ADR 버전 | ADR(승인 버전) | 대체할 ADR. 승인 시 대상 폐기 + `supersededByArtifactId` |

## 상태 전이

원칙·기준선과 같다(002 FR-008). ADR 전이 규칙(ADR 프로필)은 검토 공통 규칙에 더해 다음을 확인한다.

- 검토 요청: 사전 검사 차단 항목 없음, 담당자가 아키텍트(제안이면 막음), 어긋남이 있으면 예외 사유 + 기준선 검토자 요건(D9).
- 승인: 근거가 모두 승인 상태, 대체할 ADR이 아직 승인 상태, 기준선 재검사에서 새 어긋남 없음, 기준선 검토자 요건 충족.
- 승인 후: 대체 적용(D7), 담당자 할 일 정리.

화면 표시

| 커널 상태 | ADR 행 | 표시 |
| --- | --- | --- |
| approved(현재 승인본) | — | 승인됨(Accepted) |
| deprecated | supersededBy 있음 | 대체됨 → ADR-xxxx (Superseded) |
| deprecated | supersededBy 없음 | 폐기됨(Deprecated) |
| draft, 담당자가 아키텍트 아님 | — | 제안(넘겨받기 대기) |

## 검증 규칙 요약

| 규칙 | 시점 | 결과 |
| --- | --- | --- |
| 제목·배경·결정 없음, 대안 2개 미만 | 검토 요청 | 422 `incomplete` |
| 대체할 ADR이 승인 상태 아님·순환 | 선택, 검토 요청, 승인 | 422 `invalid-supersede` |
| 담당자가 아키텍트 아님(제안) | 검토 요청 | 403 `proposal-not-owned` |
| 기준선 어긋남 + 예외 사유 없음 | 검토 요청 | 422 `baseline-exception-required` |
| 기준선 검토자 요건 미충족 | 검토 요청·검토자 변경·승인 | 422 `reviewer-requirement` |
| 승인 시 새 어긋남 | 승인 | 409 `baseline-conflict-changed` |
| 근거 0개, 관련 기술 0개 | 검토 요청 | 경고만 |
| 개정에서 결정 변경 | 본문 저장 | 422 `decision-locked` |
| 근거 낡음(대체·폐기) | 승인 | 409 `stale-reference`(001 FR-023) |
| 시스템 이름·별칭 중복 | 시스템 등록·수정 | 409 `system-exists` |
