# 공통 커널 계약 (영역 모듈용)

5개 영역 모듈(principles, baseline, adr, review, compliance)이 공통 기반을 쓰는 방법이다. 영역 모듈은 아래 공개
서비스만 쓰고, 공통 모듈의 리포지토리나 테이블에 직접 접근하지 않는다(ADR-0004).

## ArtifactKernel (artifacts 모듈)

| 명령·조회 | 입력 | 결과·규칙 |
| --- | --- | --- |
| `create` | 유형, 영역, 부문, 제목, 요약, 본문, 본문 스키마, 담당자 | ID 발급(R7), v1 `draft` |
| `editDraft` | code, versionNo, 잠금 `version`, 변경 필드 | 초안만. 잠금 불일치 → 409 |
| `revise` | code | 승인 버전에서 새 `draft`(versionNo + 1). 열린 초안이 있으면 그것을 돌려준다 |
| `transition` | code, versionNo, 목표 상태, 사유 | 커널 불변 규칙 검사 후 영역 규칙 함수 호출 |
| `addReference` | 참조하는 버전, 대상 인용(`CODE@vN`), 관계 | 폐기·대체 대상 거부(FR-023) |
| `removeReference` | 참조 id | 초안이 아니면 감사 기록 |
| `deprecate` | code, 사유 | `lifecycle = deprecated` |
| `getVersion` | `CODE@vN` | 권한 판정 포함 |
| `findReferencing` | code | 하위 산출물 목록 |

- 영역 모듈은 상태 전이 규칙을 `TransitionRule` 함수로 등록한다. 커널은 다음 순서로 검사한다.
  1. 커널 불변 규칙
  2. 권한 정책
  3. 영역 규칙
- 커널은 모든 명령에서 같은 트랜잭션 안에 감사 기록을 남긴다.

## 도메인 이벤트 (프로세스 내, 같은 트랜잭션)

| 이벤트 | 발생 시점 | 공통 기반의 기본 처리 |
| --- | --- | --- |
| `ArtifactVersionApproved` | 버전 승인 | 이전 승인 버전 `superseded`. 하위 참조에 `needsReview` 표시, 하위가 `approved`면 `needs_review`로 전이, 담당자 WorkItem·Notification 생성(R9) |
| `ArtifactDeprecated` | 폐기 | 하위 참조 담당자에게 알림 |
| `RoleGranted`, `RoleRevoked` | 역할 변경 | 감사 기록. 다음 요청부터 반영 |
| `UserSignedUp` | 가입 완료 | 활성 admin 전원에게 역할 부여 요청 WorkItem·Notification(FR-010) |

영역 모듈은 같은 이벤트를 구독해 자기 할 일을 더 만들 수 있다.

## 권한 정책 (auth 모듈 `authorize`)

주체는 `{ userId, active, assignments: [{ role, architectArea?, divisionCode? }] }`이다. 산출물 자원은
`{ divisionCode, authorId, type, architectArea, status }`이다.

| 규칙 | 판정 |
| --- | --- |
| 비활성 사용자 | 모두 거부 |
| `admin` | 전체 조회, 사용자·분류 관리. 작성·승인은 하지 않음 |
| `auditor` | 전체 조회 + 감사 이력 |
| 역할 미지정 | `COMMON` 부문의 `approved` 버전만 조회(FR-010) |
| 부문 역할 | 그 부문 자원에 그 역할 권한(FR-014 표). `COMMON` 자원은 활성 사용자 누구나 조회 |
| `sales` | 승인 버전 조회. 리뷰는 단계·상태 필드만(본문 제외) |
| 작성자 | 부문 권한이 없어져도 본인 작성 산출물 조회. 수정·제출 불가(FR-011) |
| 겸직 | 자원의 부문에 해당하는 부여만 사용(금융 아키텍트 + 항공 수행팀 → 항공에서는 수행팀) |
| 영역 승인 | `architect`는 자기 `architectArea`의 산출물만 검토·승인 |

- 목록·검색은 같은 규칙으로 만든 조건을 SQL에 넣는다. 단건 거부는 404(존재 여부 숨김), 관리 기능 거부는 403이다.
- 각 영역 spec은 이 표를 좁힐 수 있지만 넓힐 수 없다(FR-014).

## 할 일·알림 (inbox 모듈)

| 명령 | 입력 |
| --- | --- |
| `addWorkItem` | 담당자, 종류, 원천 산출물, 이유, 기한 |
| `completeWorkItems` | 원천 산출물, 종류 |
| `notify` | 수신자, 종류, 제목, 앱 내부 링크, 할 일 id |

## 감사 (audit 모듈)

| 명령 | 입력 |
| --- | --- |
| `record` | 행위, 대상 종류·id, 전/후, 행위자(요청 컨텍스트에서 자동) |

`before`·`after`에 토큰, 인증 코드, 세션 값을 넣지 않는다(헌장 기술·배포 제약).
