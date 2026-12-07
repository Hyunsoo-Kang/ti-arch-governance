# 공통 커널 변경 (002)

001 [kernel.md](../../001-common-foundation/contracts/kernel.md)에 대한 변경이다. 이 변경은 다른 영역이 같은 방식으로
쓸 수 있게 일반적으로 만든다.

## ArtifactKernel

| 명령·조회 | 변경 |
| --- | --- |
| `create` | `divisionCode` → `divisionCodes: DivisionCode[]`(1개 이상, `COMMON`은 단독) |
| `setDivisions` | 신규. code, 부문 목록. 영역 모듈이 범위가 바뀔 때 호출(원칙: 승인본 범위 ∪ 열린 초안 범위) |
| `editDraft` | 저장 후 영역의 평문 변환 함수로 `searchText`를 갱신 |
| `transition` | `approved` 시 `approvedText` 갱신. `rejected→draft`·`in_review→draft`는 커널 불변 규칙에서 막지 않고 영역 규칙에 맡긴다(필요하면 허용으로 바꾼다). 요청 컨텍스트에 영역 모듈 표지가 없으면 영역 규칙이 거부할 수 있다 |
| `deprecate` | 하위 참조 `needsReview` 표시와 담당자 할 일(001의 승인 전파와 같은 처리). `replacementCode` 선택 |
| `addComment` | 신규. versionId, parentId?, body. 영역의 `CommentPolicy`로 쓰기 권한 판정 |
| `setCommentResolved` | 신규. commentId, resolved. 최상위 댓글만 |
| `listComments` | 신규. versionId. 버전을 볼 수 있으면 조회 |
| `list` | 필터 `divisionCode`는 "부문 중 하나라도", 검색은 `searchText`/`approvedText` |

## 등록 지점

| 등록 | 형태 | 원칙 모듈 사용 |
| --- | --- | --- |
| `TransitionRule` | 001 그대로 | 전원 승인·자기 승인 금지·부문 덮개·직접 전이 금지 |
| `PlainTextExtractor` | `(body) => string` | 서술·근거·시사점의 마크다운을 평문으로 바꿈 |
| `CommentPolicy` | `(subject, resource) => boolean` | 해당 영역 아키텍트 + 지정 검토자 |

## 권한 정책

`ArtifactResource`는 `divisionCode` 대신 `divisionCodes`를 가진다. 각 규칙은 "자원의 부문 중 하나라도"에서 001 판정을
그대로 적용한다.

| 규칙 | 판정 |
| --- | --- |
| 조회(승인본) | `COMMON` 포함이거나, 부문 중 하나에 역할이 있음 |
| 조회(승인 전) | 001 FR-015a 대상이거나, 부문 중 하나의 아키텍트 |
| 작성 | 부문 중 하나에서 그 유형의 작성 역할 |
| 검토 | 부문 중 하나에서 같은 `architectArea`의 아키텍트 |
| 반출 | `admin` 또는 아키텍트(부문 무관)가 조회할 수 있으면 반출(2026-12-07 결정, 035 — 다른 영역과 같은 규칙) |

`readScope`의 SQL 조건은 `divisions.some(code ∈ approvedIn)` 형태로 바뀐다. 기존 통합 테스트(isolation, search,
division-transfer)는 한 부문 산출물로 그대로 통과해야 한다.

## 도메인 이벤트

| 이벤트 | 변경 |
| --- | --- |
| `artifact.deprecated` | 페이로드에 `replacementCode?` 추가. 기본 처리에 하위 재검토 표시 추가 |
| `user.role_revoked` / `user.deactivated` | 원칙 모듈이 구독(검토자 자격 상실). 없으면 users 모듈에 추가. 035(2026-12-07)부터 검토자 정리는 커밋 뒤 `user.access_reduced`로 옮김(`user.deactivated`는 세션 폐기만, `user.role_revoked`는 없앰) |
