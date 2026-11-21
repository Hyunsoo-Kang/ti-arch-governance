# Data Model: 공통 기반 (Common Foundation)

모든 시각은 UTC `timestamptz`로 저장한다. ID는 내부 키 `uuid`(v7)이고, 산출물은 별도로 사람이 읽는 ID(`code`)를
갖는다. 물리 삭제하는 테이블은 없다.

## 사용자·인증

### User

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| email | citext | 고유. 허용 도메인만(FR-001) |
| name | text | 1~50자 |
| teamId | uuid | FK Team. 가입 시 고른 소속 팀. 권한 아님 |
| jobTitle | text, null | 0~50자, 선택. 권한 아님 |
| phoneCipher | bytea | 휴대폰 번호(E.164) AES-256-GCM 암호문. `PII_ENCRYPTION_KEY` |
| phoneLast4 | varchar(4) | 화면 표시용 끝 4자리 |
| status | enum `active`·`inactive` | 기본 `active` |
| theme | enum `light`·`dark`·`system` | 기본 `system`(FR-037) |
| createdAt, updatedAt | timestamptz | |

- 역할 부여가 하나도 없으면 "역할 미지정"이다(FR-010). 별도 플래그를 두지 않는다.
- `inactive`로 바꾸면 그 사용자의 모든 Session을 폐기한다(FR-003).

### AuthIdentity

로그인 방식 교체(FR-002c)를 위해 사용자와 인증 수단을 분리한다.

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| userId | uuid | FK User |
| provider | enum `email_code`·`google` | |
| subject | text | `email_code`는 이메일, `google`은 OIDC `sub` |
| createdAt, lastUsedAt | timestamptz | |

- `(provider, subject)` 고유. Google 연동 시 같은 이메일의 User에 `google` 행을 추가한다.

### VerificationCode

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| email | citext | 대상 이메일 |
| purpose | enum `signup`·`login` | |
| channel | enum `email`·`sms` | 가입은 두 채널, 로그인은 `sms`(ADR-0013) |
| codeHmac | bytea | HMAC-SHA256(pepper, code). 원문 저장 금지(FR-002b) |
| challengeHash | bytea | SHA-256(`tig_challenge` 쿠키 값). 요청한 브라우저 결합(FR-002d) |
| issuedBy | uuid, null | 비상 코드를 발급한 관리자(FR-002e). 메일 발송 코드는 null |
| signupPayload | jsonb, null | 가입 시 입력값. 코드 확인 후 User 생성에 쓴다 |
| expiresAt | timestamptz | 발급 + 10분. 비상 코드 발급 시 그 시각 + 30분 |
| attempts | int | 0~5. 5에 도달하면 무효. 챌린지별로 센다 |
| consumedAt | timestamptz, null | 사용 시각. 한 번만 사용 |
| invalidatedAt | timestamptz, null | 같은 챌린지로 다시 요청하면 이전 코드 무효화 |
| requestIp | inet | 발송 제한·감사용 |
| createdAt | timestamptz | 발송 제한 판정 기준 |

- 발송 제한(FR-002a)은 요청당 하나씩 생기는 `sms` 행으로 센다. 같은 `email`의 최근 1분 행이 1개 이상이거나 최근 1시간 행이 5개 이상이면 거부한다. 같은
  `requestIp`의 최근 1시간 행이 20개 이상이어도 거부한다.
- 유효: `consumedAt`·`invalidatedAt` 없음, `expiresAt` 미경과, `attempts < 5`.
- 확인: `email`, `purpose`, `challengeHash`가 모두 일치하는 유효한 행에서만 코드를 비교한다. 다른 챌린지의 요청과
  실패는 이 행에 영향을 주지 않는다.
- 비상 코드: 그 `email`의 유효한 행들에 새 `codeHmac`을 설정하고 `attempts`를 0으로, `expiresAt`을 30분 뒤로,
  `issuedBy`를 관리자로 바꾼다. 유효한 행이 없으면 발급할 수 없다.
- 인덱스: `(email, createdAt desc)`, `(requestIp, createdAt desc)`.

### Session

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| userId | uuid | FK User |
| tokenHash | bytea | SHA-256(쿠키 토큰). 고유 |
| createdAt | timestamptz | |
| expiresAt | timestamptz | 생성 + 12시간. 절대 만료(FR-003) |
| lastSeenAt | timestamptz | 1분 단위로 갱신. 자동 요청(`x-passive`)은 갱신하지 않음 |
| revokedAt | timestamptz, null | 로그아웃·비활성화 |
| userAgent, ip | text, inet | |

- 유효: `revokedAt` 없음, `now < expiresAt`, `now - lastSeenAt < 2h`.

## 조직

### OrgUnit (담당)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| code | text | `DAA`·`DMT`·`DFM`·`DIT` 고유 |
| name | text | 항공담당, 공항/물류담당, 금융담당, DX컨설팅담당 |
| sortOrder | int | |

### Team (팀)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| code | text | 3자리 대문자 고유(예: `DTI`) |
| name | text | 예: TI팀 |
| orgUnitId | uuid | FK OrgUnit |
| sortOrder | int | |

- 마이그레이션(0004)이 기준 데이터를 넣고 seed가 이름을 맞춘다. 데이터 격리 단위인 Division과 별개다.

## 역할·부문

### Division

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| code | text | `FIN`·`AIR`·`LOG`·`MOB`·`COMMON` 고유 |
| name | text | 금융·항공·물류·모빌리티·전사 공통 |
| sortOrder | int | |

- seed로만 만든다(FR-006). `COMMON`은 전원 조회 대상이다(FR-013).

### RoleAssignment

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| userId | uuid | FK User |
| role | enum `admin`·`architect`·`common_dev`·`delivery`·`sales`·`auditor` | FR-005 |
| architectArea | enum `AA`·`TA`·`DA`, null | `architect`일 때만 필수 |
| divisionId | uuid, null | `admin`·`auditor`는 null(전체), 나머지는 필수 |
| grantedBy | uuid | FK User |
| grantedAt | timestamptz | |
| revokedBy | uuid, null | |
| revokedAt | timestamptz, null | 회수 시 행을 지우지 않는다 |

- 활성 부여: `revokedAt` 없음. 활성 행 기준 `(userId, role, architectArea, divisionId)` 고유(부분 인덱스).
- 마지막 활성 `admin` 부여는 회수할 수 없다(FR-009). 회수 트랜잭션에서 활성 admin 수를 잠금 후 확인한다.

## 산출물 커널

### Artifact

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| code | text | `PRN-AA-0007`, `ADR-0046` 등. 고유, 불변(FR-017) |
| type | enum `PRN`·`BSL`·`ADR`·`REV`·`CMP` | |
| architectArea | enum `AA`·`TA`·`DA`, null | ID에 영역이 들어가는 유형에서 필수 |
| divisionId | uuid | FK Division. `COMMON`이면 전사 공통 |
| authorId | uuid | FK User. 바뀌지 않음(FR-011) |
| ownerId | uuid | 담당자. 재검토 할 일을 받는다 |
| lifecycle | enum `active`·`deprecated` | 폐기는 `deprecated`(FR-024) |
| latestVersionNo | int | |
| approvedVersionNo | int, null | 현재 유효한 승인 버전 |
| searchTitle | text | 최신 버전 제목 사본. 초안을 볼 수 있는 사용자의 검색용 |
| approvedTitle | text, null | 승인 버전 제목 사본. 승인본만 보는 사용자의 검색용 |
| version | int | 낙관적 락. 메타데이터 변경 시 `If-Match`와 비교, 충돌 시 409 |
| createdAt, updatedAt | timestamptz | |

- `searchTitle`과 `approvedTitle`에 `pg_trgm` GIN 인덱스를 둔다(R10).

### ArtifactVersion

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| artifactId | uuid | FK Artifact |
| versionNo | int | 1부터. `(artifactId, versionNo)` 고유 |
| status | enum | 아래 상태 참고(FR-019) |
| title | text | 1~200자 |
| summary | text | 0~1000자 |
| body | jsonb | 영역 모듈이 zod 스키마로 검증 |
| bodySchema | text | 예: `adr@1` |
| version | int | 낙관적 락. 충돌 시 409(FR-025) |
| approvedBy, approvedAt | uuid, timestamptz, null | `approvedAt`이 있으면 본문 불변 |
| needsReviewSince | timestamptz, null | "재검토 필요" 표시. 상태가 아니다(FR-019) |
| supersedesVersionId | uuid, null | 대체한 이전 버전(FR-020) |
| createdBy, createdAt, updatedAt | | |

#### 상태

`draft`(작성 중), `in_review`(검토 중), `approved`(승인), `rejected`(반려), `waived`(예외 승인),
`superseded`(대체됨), `deprecated`(폐기).

"재검토 필요"는 상태가 아니라 `needsReviewSince` 표시다. 표시가 붙어도 상태는 `approved` 그대로여서 승인 효력, 조회
범위, 본문 불변이 유지된다.

커널이 강제하는 규칙. 그 밖의 전이는 영역 spec이 정한다.

- `approvedAt`이 있는 버전의 `title`·`summary`·`body`는 상태와 관계없이 바꿀 수 없다(FR-020). 도메인 Aggregate와
  DB 트리거 양쪽에서 막는다.
- 승인된 적 없는 버전(`approvedAt` 없음)은 작성자·담당자·해당 부문 아키텍트·관리자·감사자·영역이 지정한 참여자만
  본다(FR-015a).
- 본문 수정 요청이 승인된 버전으로 오면 새 `draft` 버전(`versionNo + 1`)을 만든다. 산출물당 열린 초안은 1개다.
- 새 버전이 `approved`가 되면 이전 승인 버전은 `superseded`가 되고 `supersedesVersionId`를 기록한다.
- 상위 개정 전파(R9)는 하위 승인 버전에 `needsReviewSince`를 기록한다. 해제는 영역 spec이 정한 재검토 완료 때 한다.
- 산출물 폐기 시 `lifecycle = deprecated`, 승인 버전은 `deprecated`가 된다.

### ArtifactParticipant

`(versionId, userId)` PK. 승인 전 버전을 볼 수 있는 참여자(검토자 등). 영역 모듈이 커널을 통해 지정한다(FR-015a).

### ArtifactReference

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| fromVersionId | uuid | 참조하는 쪽 버전 |
| toArtifactId | uuid | 참조 대상 산출물 |
| toVersionNo | int | 고정 버전(FR-022) |
| relation | enum `grounds`·`applies`·`supersedes`·`relates` | 근거·적용·대체·관련 |
| needsReview | boolean | 상위 새 버전 승인 시 true |
| flaggedAt | timestamptz, null | |
| createdBy, createdAt | | |

- 대상 버전이 `superseded`·`deprecated`이거나 대상 산출물이 `deprecated`이면 새로 만들 수 없다(FR-023).
- 참조하는 버전이 이런 대상을 참조하고 있으면 승인할 수 없다.
- 역방향 조회(FR-026)는 `toArtifactId` 인덱스로 한다.
- 링크 추가·삭제는 메타데이터 변경이다. 초안이 아닌 버전의 참조 변경은 감사 이력에 남긴다(FR-021).

### IdCounter

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| type | enum | PK 일부 |
| architectArea | text | 영역 없으면 `-`. PK 일부 |
| next | int | R7 |

## 분류체계

### TaxonomyTerm

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| scheme | enum `architect_area`·`tech_category` | 사업부문은 Division을 쓴다 |
| code | text | scheme 안에서 고유, 불변 |
| label | text | 이름 변경 가능(FR-028) |
| active | boolean | 사용 중지 시 false. 산출물에 쓰인 값은 삭제할 수 없고, 쓰인 적 없는 기술 카테고리만 삭제할 수 있다(FR-028) |
| sortOrder | int | |

### ArtifactTerm

`(artifactId, termId)` PK. 산출물 단위 메타데이터이며 버전과 무관하다(FR-021).

### Tag, ArtifactTag

- Tag: `id`, `name`(정규화: 소문자·공백 하나, 고유), `createdBy`, `createdAt`.
- ArtifactTag: `(artifactId, tagId)` PK.
- 제안(FR-029)은 `pg_trgm` 유사도와 접두 일치로 상위 10개를 준다.

## 감사·할 일·알림

### AuditEntry

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | bigint identity | PK |
| occurredAt | timestamptz | |
| actorId | uuid, null | 로그인 전 행위는 null |
| actorEmail | citext, null | 가입 전·실패 시도 식별 |
| action | text | 예: `auth.login.succeeded`, `role.granted`, `artifact.version.approved` |
| targetType | text | `user`·`artifact`·`taxonomy_term` 등 |
| targetId | text, null | |
| before, after | jsonb, null | 변경 전·후. 토큰·코드는 넣지 않는다 |
| traceId | text | 요청 추적 번호 |
| ip | inet, null | |

- UPDATE·DELETE·TRUNCATE 거부 트리거와 INSERT·SELECT만 가진 앱 역할(R8, FR-031).
- 인덱스: `occurredAt`, `(actorId, occurredAt)`, `(targetType, targetId)`, `(action, occurredAt)`.

### WorkItem (할 일)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| assigneeId | uuid | |
| kind | text | `needs_review`·`role_request` 등. 영역이 추가 |
| sourceArtifactId | uuid, null | |
| reason | text | 화면 표시용 |
| dueAt | timestamptz, null | |
| doneAt | timestamptz, null | |
| createdAt | timestamptz | |

### Notification

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| recipientId | uuid | |
| kind | text | |
| title | text | |
| link | text | 앱 내부 경로 |
| workItemId | uuid, null | |
| readAt | timestamptz, null | |
| createdAt | timestamptz | |

- 역할 부여 요청(FR-010)은 활성 admin 전원에게 Notification + WorkItem을 만든다.

## 관계 요약

```text
User 1─* AuthIdentity
User 1─* Session
User 1─* RoleAssignment *─0..1 Division
Artifact 1─* ArtifactVersion 1─* ArtifactReference *─1 Artifact(대상)
Artifact *─1 Division, Artifact *─* TaxonomyTerm, Artifact *─* Tag
User 1─* WorkItem, User 1─* Notification
AuditEntry → (actor, target) 느슨한 참조. FK를 두지 않아 대상이 바뀌어도 기록이 남는다
```
