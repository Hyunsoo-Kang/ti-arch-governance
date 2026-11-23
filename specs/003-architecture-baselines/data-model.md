# Data Model: 아키텍처 기준선 관리

001·002 데이터 모델 위에 만든다. 이 문서는 바뀌는 커널·검토 공통 모듈과 새 테이블만 적는다. 근거는
[research.md](research.md)의 B 번호다.

## 커널 변경 (artifacts 모듈)

### ReferenceRelation (값 추가, B6)

- `extends`를 더한다. 부문 기준선 버전 → 같은 영역 전사 공통 기준선 버전. 기준선 버전당 최대 1개(기준선 모듈이 확인).
- 기존 전파(개정 승인·폐기 → 하위 참조 `needsReview` + 담당자 할 일)는 관계 종류와 무관하게 그대로 동작한다.

### ArtifactComment (칸 추가, B9)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| anchor | varchar(40), null | 댓글 대상 위치. 기준선은 `item:{no}`. 답글은 상위 댓글 값을 따른다. 커널은 형식을 해석하지 않는다 |

### 커널 명령 추가 (B10)

- `flagNeedsReview(versionId, reason)`: 승인 버전에 `needsReviewSince`를 붙이고 감사(`artifact.needs_review_flagged`)를
  남긴다. 할 일은 호출한 모듈이 만든다. 이미 붙어 있으면 아무것도 하지 않는다.

## 검토 공통 모듈 (reviews, B1)

002 원칙 모듈의 테이블을 이름만 바꿔 옮긴다. 칸·제약·인덱스는 002 [data-model.md](../002-architecture-principles/data-model.md)와
같다. 마이그레이션은 `ALTER TABLE … RENAME`과 enum 이름 변경으로 데이터를 그대로 둔다.

| 002 이름 | 003 이름 |
| --- | --- |
| `principle_review_request` | `artifact_review_request` |
| `principle_reviewer` | `artifact_reviewer` |
| `principle_version_editor` | `artifact_version_editor` |
| enum `PrincipleRequestKind` / `PrincipleRequestStatus` / `PrincipleDecision` | `ReviewRequestKind` / `ReviewRequestStatus` / `ReviewerDecision` |

- 열린 요청은 버전마다 하나뿐이라는 부분 고유 인덱스(002 0013)도 이름을 바꿔 유지한다.

## 분류 모듈 (taxonomy)

### Technology (신규, B4)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| name | varchar(120) | 표시 이름 |
| normalizedName | varchar(120) | 소문자·공백·하이픈·점 제거. 고유 |
| aliases | text[] | 별칭(최대 10개, 각 60자) |
| normalizedAliases | text[] | 정규화 별칭. GIN. 다른 기술의 `normalizedName`·별칭과 겹칠 수 없음(응용 계층 검사) |
| defaultCategoryId | uuid | FK TaxonomyTerm(kind = 기술 카테고리) |
| active | boolean | 기본 true. 사용 중지·병합 시 false |
| mergedIntoId | uuid, null | 병합된 경우 남는 기술. 항상 최종 기술을 가리킨다(체인 없음) |
| createdBy | uuid | |
| createdAt, updatedAt | timestamptz | |

- 해석 함수 `resolve(id) = mergedIntoId ?? id`.
- 이름 검색은 `name`·별칭 trigram(`pg_trgm`)으로 한다.
- 지우지 않는다. 쓰이지 않은 기술도 사용 중지로만 정리한다.

### TaxonomyTerm (칸 추가, US7)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| parentId | uuid, null | FK TaxonomyTerm(자기 참조). `tech_category`만 쓴다. null = 대분류, 값 = 소분류(상위는 대분류만, 2단계까지) |
| specTemplate | jsonb, null | 소분류만. `SpecField[]`(최대 12개). FR-032 |

SpecField: `{ key, label, type, unit?, bound?, options? }`

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| key | string | `^[a-z][a-z0-9_]{0,29}$`, 틀 안에서 고유 |
| label | string | 1~40자 |
| type | enum | `text`·`number`·`select`·`boolean`·`date` |
| unit | string, null | `number`만. 최대 10자(예: `GB`, `일`) |
| bound | enum, null | `number`만. `min`(이상)·`max`(이하)·null(같음) |
| options | string[] | `select`만. 1~20개, 각 1~40자 |

- 기준 항목·기술 기본 카테고리는 소분류(`parentId` 있음)만 새로 고를 수 있다. 예전 한 단계 카테고리를 가리키는 항목은 읽을 때
  기술의 기본 소분류로 보인다(FR-037).

### TechnologyRelation (신규, US7)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| fromId | uuid | FK Technology |
| toId | uuid | FK Technology. `fromId ≠ toId`(CHECK) |
| kind | enum `TechnologyRelationKind` | `runs_on`(동작 기반)·`provided_by`(제공)·`implements`(구현)·`succeeds`(후속) |
| versionNote | varchar(100), null | 버전 조건(예: `3.x는 Java 17 이상`) |
| createdBy | uuid | |
| createdAt | timestamptz | |

- 고유: `(fromId, toId, kind)`. 같은 종류 안에서 순환 금지(응용 계층에서 경로 검사).
- 병합 시 병합되는 기술의 관계를 남는 기술로 옮기고, 중복·자기 관계는 지운다.
- 감사: `technology.relation_added`, `technology.relation_removed`.

## 기준선 모듈 (baselines)

### Baseline (신규)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| artifactId | uuid | PK, FK Artifact(type = BSL) |
| nextItemNo | int | 다음 항목 번호. 1부터, 줄지 않음(FR-005) |
| replacedByArtifactId | uuid, null | 폐기 시 대체 기준선(FR-014). 대상은 승인된 BSL, 자기 자신 불가 |

### 기준선 버전 본문 `baseline@1` (커널 `ArtifactVersion.body`, B2)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| overview | string | 마크다운, 0~10,000자(검토 요청 시 필수 아님) |
| scope | object | `{ kind: 'common' }` 또는 `{ kind: 'divisions', codes: DivisionCode[] }`(1개 이상, `COMMON` 제외) |
| items | Item[] | 0~200개. 배열 순서 = 표시 순서. 검토 요청 시 1개 이상 |

Item:

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| no | int | 서버가 발급. 버전 안에서 고유 |
| technologyId | uuid | Technology. 저장 시 `resolve` 결과로 정리 |
| categoryId | uuid | 기술 카테고리. 사용 중인 카테고리만 새로 고를 수 있음 |
| minVersion, maxVersion | string, null | `^\d+(\.\d+){0,3}$`. 최소 ≤ 최대 |
| level | enum | `standard`·`allowed`·`assess`·`sunset`·`prohibited` |
| sunsetOn | date, null | `level = sunset`일 때만. 검토 요청 시 필수, 요청일(KST)보다 뒤 |
| description | string | 마크다운, 0~2,000자 |
| replacementNo | int, null | 같은 버전의 다른 항목 번호, 대상 수준은 standard·allowed·assess만 |
| specs | Spec[] | 0~20개(없으면 `[]`로 읽음). FR-033 |

Spec: `{ key, label, type, unit, bound, value }`

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| key | string, null | 틀 칸 키. null = 자유 칸 |
| label | string | 1~40자. 틀 칸이면 저장 시 틀 이름을 복사(승인 후 틀이 바뀌어도 뜻 유지) |
| type | enum | 틀 칸이면 틀 형식, 자유 칸은 `text` |
| unit | string, null | 틀에서 복사 |
| bound | enum, null | 틀에서 복사 |
| value | string | 1~200자. `number`는 숫자, `boolean`은 `true`/`false`, `date`는 YYYY-MM-DD, `select`는 보기 중 하나 |

- `specs`는 선택 필드로 더하므로 본문 형식 이름은 `baseline@1` 그대로다(기존 본문은 `specs = []`).
- `title` = 이름(1~120자), `summary` = 개요 첫 문단 평문(자동, 최대 1000자).
- 근거 원칙과 기반 기준선은 본문이 아니라 커널 참조(`grounds`, `extends`)다.

### BaselineItem (신규, 조회용 행, B3)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| versionId | uuid | FK ArtifactVersion. PK 일부 |
| itemNo | int | PK 일부 |
| technologyId | uuid | FK Technology(저장 시점 값. 조회는 `resolve`) |
| categoryId | uuid | FK TaxonomyTerm |
| minVersion, maxVersion | varchar(20), null | 원문 |
| minKey, maxKey | int[], null | 비교용(빈 자리 0 / 최대는 빈 자리 무한대 처리) |
| level | enum `BaselineLevel` | |
| sunsetOn | date, null | |
| replacementNo | int, null | |
| position | int | 표시 순서 |

- 본문 저장 때 같은 트랜잭션에서 그 버전 행을 지우고 다시 쓴다. 승인 이후에는 바뀌지 않는다.
- 인덱스: `(technologyId)`, `(categoryId, level)`, `(level, sunsetOn)`.

### BaselineSunsetNotice (신규, B10)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| versionId | uuid | PK 일부 |
| itemNo | int | PK 일부 |
| notifiedAt | timestamptz | 같은 항목 기한 경과를 두 번 알리지 않음 |

## 상태 전이

원칙과 같다(002 FR-008). 기준선 `TransitionRule`(BSL)은 검토 공통 모듈 규칙(전원 승인·자기 승인 금지·부문 덮개·직접 전이
금지)에 더해 승인 시 다음을 확인한다.

- 근거 원칙 참조가 모두 승인 상태(대체·폐기 아님)이고 범위를 덮는다(FR-008·FR-013).
- 기반 참조가 있으면 승인 상태다.
- 항목 검사(B5·B7): 같은 기술의 범위 겹침 없음, 기반 항목 중복 재정의 없음, 퇴출 예정 항목 기한 있음.

## 검증 규칙 요약

| 규칙 | 시점 | 결과 |
| --- | --- | --- |
| 근거 1개 이상, 항목 1개 이상 | 검토 요청 | 422 `incomplete` |
| 근거 범위 덮개 | 근거 선택, 검토 요청 | 422 `grounds-scope` |
| 같은 기술 범위 겹침 | 검토 요청 | 422 `item-overlap` |
| 퇴출 예정 기한 없음·지남 | 검토 요청 | 422 `sunset-date` |
| 퇴출 예정·금지 대체 없음 | 검토 요청 | 경고만(`warnings`) |
| 동작 기반·제공 대상이 모두 금지·퇴출 예정 | 검토 요청 | 경고만(`relation-conflict`) |
| 스펙 형식 위반 | 본문 저장 | 422 `validation`(`items.{i}.specs.{j}`) |
| 소분류가 아닌 카테고리 지정 | 본문 저장, 기술 등록 | 422 `validation` |
| 관계 중복·자기·순환 | 관계 추가 | 409 `technology-relation-invalid` |
| 기반 대상(같은 영역·전사 공통·승인) | 기반 지정 | 422 `invalid-base` |
| 기반 항목 중복 재정의 | 검토 요청 | 422 `override-overlap` |
| 근거·기반 낡음(대체·폐기) | 승인 | 409 `stale-reference`(001 FR-023) |
| 기술 이름·별칭 중복 | 기술 등록·수정 | 409 `technology-exists`(기존 기술 포함) |
| 동시 저장 | 초안 저장 | 409 + 최신 버전(001 FR-025) |
