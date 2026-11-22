# Research: 아키텍처 기준선 관리

spec의 결정 중 설계가 필요한 것을 정리한다. 001(R1~R16)과 002(P1~P12)의 결정은 그대로 따르고, 여기서는 B로 번호를
매긴다.

## B1. 검토 워크플로 공통화

- Decision: 002에서 원칙 모듈 안에 둔 다중 검토·공동 편집 기능을 공통 모듈 `reviews`로 옮기고, 원칙과 기준선이 함께 쓴다.
  - 테이블 이름을 바꾼다(데이터는 그대로 옮긴다).
    - `principle_review_request` → `artifact_review_request`
    - `principle_reviewer` → `artifact_reviewer`
    - `principle_version_editor` → `artifact_version_editor`
    - enum도 `ReviewRequestKind`·`ReviewRequestStatus`·`ReviewerDecision`으로 바꾼다.
  - 도메인(`outcomeOf`·`missingCoverage`·`checkDecider`·`checkReason`)과 응용 서비스(요청·검토자 추가/제거·결정·철회·
    폐기 요청·자격 상실 처리)를 `reviews` 모듈로 옮긴다.
  - 영역 차이는 `ReviewProfile` 등록으로 끼운다. 프로필은 다음을 제공한다.
    - 산출물 유형(`PRN`, `BSL`)과 영역 표지(AsyncLocalStorage, 002의 `insidePrinciples`를 일반화한 `insideArea(type)`)
    - 범위 읽기(버전 본문 → 부문 목록)
    - 검토 요청 전 검사(원칙: 네 항목 필수·관련 원칙 상태 / 기준선: 근거·항목·겹침·기한·기반 검사)
    - 승인·폐기 시 후처리(원칙: 카탈로그 순위 / 기준선: 항목 행 확정·기반 정리)
    - 할 일·알림 종류 접두어(`principle_`, `baseline_`)와 화면 링크
  - 002 원칙 API·화면·E2E는 바뀌지 않아야 한다. 할 일 종류 문자열도 유지한다(`principle_review` 등).
- Rationale: 같은 규칙(지정 검토자 전원 승인, 편집자 검토 불가, 부문 덮개, 철회 시 초기화)이 두 번째 영역에서 그대로
  필요하다. 002 P5에서 "공통화가 필요하면 그때 옮긴다"고 정한 시점이 지금이다. 복제하면 규칙 수정 때 두 곳이 어긋난다.
  ADR·리뷰 영역도 이 모듈을 쓸 수 있다.
- Alternatives considered:
  - 기준선 모듈에 복제 → 코드·테이블이 두 벌이 되고, 자격 상실 이벤트 구독도 두 번 한다.
  - 커널(`artifacts`)에 넣기 → 커널이 너무 커진다. 검토는 커널의 공개 API(전이·참여자·할 일)만 쓰므로 별도 모듈로
    충분하다.
- 기록: ADR-0020 "다중 검토 워크플로를 공통 모듈로 둔다".

## B2. 기준선 본문 구조

- Decision: 커널 `ArtifactVersion` 칸을 이렇게 쓴다.
  - `title` = 기준선 이름(120자). `summary` = 개요 첫 문단 평문(최대 1000자, 자동).
  - `body` = `baseline@1` 스키마이다.
    - `overview`: 마크다운, 최대 10,000자
    - `scope`: 원칙과 같은 `{ kind: 'common' } | { kind: 'divisions', codes }`
    - `items`: 항목 배열, 순서가 표시 순서다. 각 항목은 `{ no, technologyId, categoryId, minVersion, maxVersion, level,
      sunsetOn, description, replacementNo }`이다.
  - 근거 원칙과 기반 기준선은 본문이 아니라 커널 참조로 저장한다(B6).
  - zod 스키마는 `modules/baselines/domain/baseline-body.ts`에 둔다.
- 항목 번호: 기준선 테이블 `baseline.nextItemNo`에서 발급한다. 편집기는 새 항목에 번호를 비워 보내고, 서버가 저장 때
  번호를 매겨 돌려준다. 개정 초안은 직전 승인본 본문을 복사하므로 번호가 유지되고, 지운 번호는 다시 쓰지 않는다(FR-005).
- Rationale: 커널 본문을 진실의 원천으로 두면 불변·버전·비교·평문 검색이 원칙과 같은 경로를 탄다(FR-030).
- Alternatives considered: 항목을 별도 테이블에만 두기 → 커널 버전 불변 규칙·복사·비교를 다시 만들어야 한다.

## B3. 항목 조회용 행 테이블

- Decision: 본문과 별도로 `baseline_item` 행 테이블을 둔다. 버전마다 본문 저장(`editDraft`) 때 같은 트랜잭션에서
  지우고 다시 쓴다. 칸은 `versionId`, `itemNo`, `technologyId`, `categoryId`, `minVersion`·`maxVersion`(정렬용 숫자 배열
  포함), `level`, `sunsetOn`, `replacementNo`, `position`이다.
  - 목록의 기술 카테고리 필터와 항목 대상 검색, 기준표, 기한 경과 검사가 이 테이블을 쓴다.
  - 승인된 버전의 행은 본문과 같이 바뀌지 않는다.
- Rationale: 항목 5,000개에서 JSON 본문을 매번 펼치면 1초(SC-005)를 맞추기 어렵다. 행 테이블은 인덱스(`technologyId`,
  `categoryId`, `level`, `sunsetOn`)로 바로 걸러진다.
- Alternatives considered: PostgreSQL JSONB 경로 인덱스 → 쿼리가 복잡하고 기술 병합(B4) 해석과 합치기 어렵다.

## B4. 공유 기술 목록

- Decision: `taxonomy` 모듈에 `technology` 테이블을 둔다. 분류 데이터이므로 분류 관리 화면의 세 번째 탭에서 관리한다.
  - 칸: `id`, `name`(120자), `normalizedName`(소문자·공백 제거, 고유), `aliases`(text[], 정규화 값 별도 칸에 GIN), `defaultCategoryId`,
    `active`, `mergedIntoId`, `createdBy`, `createdAt`.
  - 등록: 아키텍트(영역 무관)와 관리자. 이름·별칭이 기존 기술과 정규화 값으로 겹치면 409와 함께 그 기술을 돌려준다(FR-003a).
  - 병합: 관리자가 A를 B로 병합하면 A에 `mergedIntoId = B`, `active = false`를 기록한다. 조회는 항상 `mergedIntoId`를 따라가
    최종 기술로 해석한다(한 단계로 유지: 병합 시 A를 가리키던 다른 병합도 B로 바꾼다). 그래서 초안·승인본 본문을 고치지
    않고도 화면·기준표·충돌 판정이 남는 기술로 묶인다(FR-003b). 다음 초안 저장 때 본문의 id도 B로 정리된다.
  - 변경·병합·사용 중지는 감사(`technology.*`)에 남긴다.
  - 초기 seed는 자주 쓰는 기술 약 60건(카테고리별)이다.
- Alternatives considered: 기술을 산출물(버전 있는 문서)로 관리 → 승인 절차가 과하다. 태그 재사용 → 기본 카테고리·별칭·
  병합이 없다.

## B5. 버전 범위

- Decision: 최소·최대 버전을 문자열(`^\d+(\.\d+){0,3}$`)로 받고, 비교용으로 정수 배열(빈 자리는 0, 최대값의 빈 자리는
  무한대 취급)을 행 테이블에 함께 둔다.
  - 표시 문자열은 도메인 함수가 만든다: 최소만 → "17 이상", 최대만 → "8 이하", 둘 다 같은 주 버전 → "3.2 ~ 3.9", 둘 다 비면
    "모든 버전".
  - "3"을 최대로 적으면 3.x 전체(3.999…)로 해석한다. 사용자가 "3.x"처럼 와일드카드를 쓰면 입력 단계에서 "최대 3"으로 바꾼다.
  - 겹침 판정은 구간 교차로 한다(FR-009, 재정의 판정 FR-010b).
- Rationale: 향후 컴플라이언스가 "프로젝트의 PostgreSQL 14"를 판정할 수 있다(2026-11-22 확인). semver 라이브러리는
  필요 없다(숫자 4단계 비교면 충분, 헌장 V).

## B6. 근거 원칙과 기반 기준선 참조

- Decision: 커널 참조를 쓴다.
  - 근거 원칙 = `relation: grounds`, 대상 PRN 승인 버전. 기준선 모듈이 `setReferences`로 초안의 근거 목록을 통째로 바꾼다.
  - 기반 기준선 = 새 관계 `relation: extends`, 대상 BSL(전사 공통, 같은 영역, 승인) 버전. 버전당 최대 1개.
  - 커널의 기존 전파(개정 승인·폐기 시 하위 참조 `needsReview` + 담당자 할 일)가 그대로 FR-015·FR-010c를 만족한다. 할 일
    문구는 커널이 상류 인용(`PRN-TA-0002@v2 승인으로…`)을 넣으므로 원인이 보인다.
  - 근거 덮개 검사(FR-008): 원칙 승인본의 `scope`가 기준선 `scope`를 모두 덮는지 기준선 모듈이 확인한다(선택 창 후보
    조회와 검토 요청 시).
- Alternatives considered: 근거를 본문에 원칙 코드로 저장 → 커널 전파·양방향 조회를 다시 만들어야 한다.

## B7. 유효 항목(상속) 계산

- Decision: 도메인 순수 함수 `effectiveItems(baseItems, ownItems)`를 둔다.
  - 자기 항목마다 같은 기술(병합 해석 후)이고 버전 범위가 겹치는 기반 항목을 찾는다. 있으면 그 기반 항목을 재정의한다.
  - 기반 항목 하나를 자기 항목 둘 이상이 재정의하면 검토 요청을 막는다(spec 엣지 케이스).
  - 결과 항목은 `origin: inherited | overridden | added`와, 재정의면 원래 기반 항목(인용용 `BSL-TA-0001@v3 #4`)을 가진다.
  - 상세·검토·반출·기준표가 같은 함수를 쓴다. 기반 버전은 참조에 고정된 버전이다.
- 기준표에서는 각 부문 기준선이 고정한 기반 버전이 아니라 기반 기준선의 최신 승인본과 비교한다. 고정 버전이 낡았으면
  이미 재검토 필요가 붙어 있으므로(B6) 화면에 그 표시를 함께 보인다.

## B8. 기술 기준표

- Decision: API `GET /baselines/radar`가 서버에서 칸을 계산해 돌려준다.
  1. 볼 수 있는 범위(001 노출 규칙)의 승인·활성 기준선 최신 승인본을 고른다. 부문 필터가 있으면 전사 공통 + 그 부문
     범위인 것만.
  2. 각 기준선의 `baseline_item` 행을 읽고 기술 병합을 해석한다.
  3. 부문 필터가 있으면 그 부문 기준선의 유효 항목 계산으로 재정의된 기반 항목을 뺀다(FR-026). 없으면 재정의 항목에
     부문 표시만 단다.
  4. 같은 기술이 상속 관계 없는 서로 다른 기준선에서 다른 수준이면 `conflict: true`를 단다(FR-026a).
  5. 카테고리(분류 순서) × 수준 칸으로 묶고 칸 안은 기술 이름 가나다순.
- 응답은 항목 5,000개 기준 약 600KB 이하로, 화면이 한 번에 받는다. 검색(강조)과 "충돌만 보기"는 클라이언트에서 한다.
- Alternatives considered: 클라이언트에서 계산 → 노출 규칙을 클라이언트에 맡길 수 없다. 미리 계산 테이블 → 승인·병합·
  권한 조합마다 갱신해야 해서 복잡하다(헌장 V). 1초 안에 충분히 계산된다(인덱스 조회 + 메모리 묶기).

## B9. 항목 댓글

- Decision: 커널 `artifact_comment`에 선택 칸 `anchor`(문자열, 최대 40자)를 더한다. 기준선은 `item:{no}`를 쓴다. 커널은
  값 형식을 해석하지 않고 저장·조회만 한다. 답글은 상위 댓글의 `anchor`를 따른다.
- Rationale: ADR·리뷰도 "어느 부분에 대한 댓글인지"가 필요할 가능성이 크다. 칸 하나로 충분하다.

## B10. 퇴출 기한 경과

- Decision: Vercel Cron(매일 00:10 KST)이 `POST /internal/cron/baseline-sunsets`를 부른다. 요청은 `CRON_SECRET`
  헤더로 인증한다.
  - 승인·활성 기준선의 최신 승인본에서 `level = sunset`이고 `sunsetOn < 오늘(KST)`인 항목을 찾는다.
  - 기준선 버전에 아직 이 원인으로 표시하지 않았으면 커널 신규 명령 `flagNeedsReview(versionId, reason)`으로 재검토
    필요를 붙이고 담당자에게 할 일 `baseline_sunset_passed`(원인: 항목 번호·기술·기한)를 만든다.
  - 같은 항목으로 두 번 표시하지 않도록 `baseline_sunset_notice(versionId, itemNo)`에 기록한다.
  - 재검토 완료는 커널 `clearNeedsReview`를 그대로 쓴다.
- Rationale: 헌장의 비동기 규칙(Outbox·Cron, 상주 워커 금지)에 맞는다. 하루 단위면 충분하다(FR-006b).
- Alternatives considered: 조회할 때마다 계산 → 할 일·알림을 만들 시점이 없다.

## B11. 기준선 편집기

- Decision: 원칙 편집기의 자동 저장(`use-autosave`)·충돌 대화상자·마크다운 필드를 `features/review-editor`(공용)로 옮겨
  함께 쓴다. 기준선 편집기는 다음으로 구성한다.
  - 이름·개요·적용 범위·기반 기준선 선택·근거 원칙 선택
  - 항목 표: 행마다 기술(검색 + 즉시 등록 콤보박스), 카테고리(표준 `SpringDropdown`, 기술의 기본 카테고리로 자동 채움),
    최소·최대 버전, 채택 수준(표준 `SpringDropdown`), 퇴출 기한(수준이 퇴출 예정일 때만), 설명(펼침), 대체 항목(같은 버전
    항목 선택)
  - 행 추가·삭제·끌기·키보드 이동(`@dnd-kit/sortable`, 002와 같음)
  - 기반이 있으면 상속 항목을 흐리게 보여 주고 "재정의" 버튼으로 같은 기술 항목을 미리 채워 추가한다.
  - 검사 결과(겹침·기한·대체 없음 경고·근거 덮개)는 항목 옆과 상단 요약에 보여 준다. 서버 검사와 같은 도메인 규칙을
    `packages`가 아닌 API 응답 `problems`로 받는다(규칙을 한 곳에 둔다).
- 디자인은 001/002 표준을 따른다: 이미지 헤더(AdminHeading), 한 줄 툴바, 표준 드롭다운, 번호 페이지네이션, 투명 표.

## B12. 버전 비교·인용·반출

- 비교: 웹에서 항목 번호로 맞춰 추가·삭제·수준 변경·범위 변경·설명 변경(diffWords)을 표로 보여 준다(FR-021). 이름·개요는
  원칙 비교와 같은 방식, 근거·기반은 참조 목록 차이로 보여 준다. API는 두 버전을 각각 돌려준다.
- 항목 인용: 상세 항목 행의 복사 버튼, 주소는 `/baselines/{code}/v/{n}#item-{no}`. 열면 그 행으로 스크롤하고 강조한다.
- 반출: 002 P9와 같은 방식이다. `POST /baselines/exports`(범위: 기준표 필터 또는 기준선 ID@버전)로 감사·워터마크 값을 받고
  인쇄 화면(`/baselines/radar/print`, `/baselines/{code}/print`)이 그린다.

## B13. 할 일·알림 종류

| kind | 받는 사람 | 생성 | 완료 |
| --- | --- | --- | --- |
| `baseline_review` | 지정 검토자 | 검토·폐기 요청 | 본인 결정, 반려, 철회, 자격 상실 |
| `baseline_rejected` | 작성자·편집자 | 반려 | 재요청 |
| `baseline_reviewer_needed` | 요청자 | 남은 검토자 0명 | 검토자 추가, 철회 |
| `baseline_sunset_passed` | 기준선 담당자 | 퇴출 기한 경과(B10) | 재검토 완료 또는 개정 승인 |
| `needs_review` | 기준선 담당자 | 근거 원칙·기반 기준선 개정·폐기(커널) | 재검토 완료 또는 개정 승인 |

알림만 보내는 것: 승인(`baseline_approved`), 댓글(`comment_added`, 002와 같음).

## B14. 기존 BSL 데이터와 일반 산출물 API

- 001·002에서는 기준선 모듈이 없어 커널 일반 API로 BSL을 만들 수 있었다(seed `BSL-TA-0001`, 본문 `{ text }`,
  `bodySchema: 'baseline@1'`).
- Decision: 마이그레이션에서 기존 BSL 버전 본문을 새 `baseline@1`로 바꾼다(`overview = text`, `scope` = 산출물 부문,
  `items = []`). 승인된 기존 BSL은 항목이 없으므로 기준표에 나오지 않고, 개정으로만 항목을 넣는다. 기존 참조(grounds)는
  그대로 둔다. `baseline` 행(`nextItemNo = 1`)도 만든다.
- 이후 BSL 생성·전이·폐기는 기준선 모듈만 할 수 있다. 커널 일반 `POST /artifacts`는 PRN과 같이 BSL을 거부하고, BSL
  `TransitionRule`은 영역 표지 없는 전이를 거부한다.
- 운영 DB에 BSL이 있는지는 배포 전에 읽기 전용 쿼리로 확인한다(없으면 변환은 아무것도 하지 않는다).

## B15. 재검토 필요 원인

- Decision: 상세의 `needsReviewCauses`는 저장하지 않고 조회 때 계산한다.
  - 그 버전의 커널 참조 중 `needsReview = true`인 것 → "근거 원칙 `PRN-TA-0002`가 v2로 개정됨/폐기됨", "기반 기준선
    `BSL-TA-0001`이 v4로 개정됨/폐기됨"(대상 산출물의 현재 승인 버전·상태로 문구 결정)
  - `baseline_sunset_notice` 행 → "항목 #5 CentOS 퇴출 기한(2026-10-31) 지남"
  - 재검토 완료(`clearNeedsReview`) 뒤에는 커널이 참조 표시를 지우므로 원인도 사라진다. 기한 경과 알림 행은 남지만, 버전의
    `needsReviewSince`가 비어 있으면 원인 목록에 넣지 않는다(항목의 "기한 지남" 표시는 계속 보인다).
- Rationale: 원인의 출처가 이미 커널 참조와 알림 행에 있어 별도 저장이 필요 없다(헌장 V).
