# 025 웹 조회 오류 표시·제출 처리 정리

웹(apps/web)만 바꾼다. API와 계약은 그대로. 헌법 "설계 원칙" 중 상태는 오해할 수 없게(4)·실패 동작도 설계 대상(5)·
변경은 한곳에(1)·잘못된 추상화보다 중복(2)에 맞춘다.

## 문제

- **조회 실패가 안 보였다.** TanStack Query를 쓰는 화면 대부분이 로딩·데이터만 그려서, 요청이 실패하면 빈 목록·"없음"·
  옛 값·끝없는 스켈레톤으로 보였다. 실패와 "정말 없음"이 같은 모양이라 사용자가 잘못 판단한다(예: 템플릿을 못 읽었는데
  빈 편집기로 보여 덮어쓰기, 사전 판정을 못 읽었는데 "아직 없음"으로 보여 AI를 다시 돌림).
- **제출 처리 복사.** `useState<LoadingState>`/`busy` + `error` + try/catch + `setError(problem(cause))`가 수십 곳에 복사되어 있었다.
- **작은 중복.** 프로젝트 참조(`부문/코드`) 만들기·나누기, 인용(`CODE@vN #항목`) 파싱, "새 승인본에 밀린 옛 버전" 띠가 여러 벌.
- **조용한 기본값.** 검토 공통 컴포넌트가 `area`를 빠뜨리면 `principles`로 동작했고, 폐기 대화 상자는 `approved` 불리언 하나로
  서로 다른 두 흐름(초안 바로 폐기 / 승인본 폐기 요청)을 갈랐다.

## 변경

- `shared/ui/query-error.tsx` `QueryError` — 쿼리(또는 `{isError, error, isFetching, refetch}`)를 받아 실패면 문제 메시지와
  "다시 불러오기"를 그린다(`EmptyState`의 error 모양, 좁은 자리는 `compact`). 호출처는 본문 자리에
  `q.isError ? <QueryError/> : 본문`으로 둔다. 조회 기반 화면 55개 파일에 적용.
- `shared/lib/use-submit.ts` `useSubmit` — `{ run, state, busy, error, clearError, reset }`. `run`은 성공 여부를 돌려주고
  `state`는 `LoadingButton`에 그대로 쓴다. 32개 파일(폐기 대화 상자 포함) 전환. 성공할 때만 닫기·새로고침·이동은 그대로.
- `shared/lib/project-ref.ts` — `projectRefOf`·`parseProjectRef`·`divisionOfProjectRef`·`codeOfProjectRef`.
- `shared/lib/artifact-code.ts` `parseCitation` — 서버 인용 문법과 같게. `citationHref`·`citedHref`·`groundOfCitation`·
  `parseVersionCitation`이 이것을 쓴다.
- `record-view.ts` `newerApprovedVersionNo` + `record-panels.tsx` `SupersededVersionNotice` — 원칙·기준선·ADR 상세 공통.
- 검토 공통 컴포넌트(ReviseButton·DeprecateDialog·ScopePicker·RequestReviewDialog/Button·ReviewPanel)의 `area` 필수.
  `DeprecateDialog`는 버전 상태로 `discard`/`request` 두 갈래를 정하고, 요청 전용 칸(대체 문서·검토자)과 그 조회를 분리.

## 남긴 것

- 조회: 실패해도 남는 값이 참인 곳(필터 선택지, 개수 배지, 태그 제안, 툴바 프로젝트 필터 등)은 그대로.
  이미 Alert로 오류를 보이던 목록 4곳(원칙·프로젝트·카탈로그·리뷰 목록)은 다시 시도 버튼 없이 그대로.
- 제출: 오류 코드별 분기(409 stale·conflict·review-exists·unresolved-comments 등), 필드 오류 채우기, 한 오류 상태를 두
  동작이 함께 쓰는 곳, useMutation 자체 상태나 onError 콜백을 쓰는 곳은 그대로.
