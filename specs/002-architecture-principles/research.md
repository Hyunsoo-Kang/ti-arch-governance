# Research: 아키텍처 원칙 관리

spec의 결정 중 설계가 필요한 것을 정리한다. 001의 결정(R1~R16)은 그대로 따르고, 여기서는 P로 번호를 매긴다.

## P1. 여러 부문 적용 범위

- Decision: 001 산출물의 `divisionId` 한 칸을 `ArtifactDivision(artifactId, divisionId)` 집합으로 바꾼다.
  - `COMMON`은 단독으로만 쓴다(`COMMON` + 금융 같은 조합 금지). 기존 행은 마이그레이션에서 한 행으로 옮긴다.
  - `ArtifactResource.divisionCode`를 `divisionCodes: DivisionCode[]`로 바꾼다.
  - 정책 판정은 "부문 중 하나라도"로 계산한다. 조회는 부문 하나라도 권한이 있으면 되고, 작성·메타데이터 변경은
    그 부문 하나에서 쓸 권한이 있으면 된다. 검토는 그 부문의 해당 영역 아키텍트여야 한다.
  - 목록 SQL은 `divisions: { some: { division: { code: { in: scope } } } }`로 바꾼다.
  - 원칙의 적용 범위는 버전 본문의 일부로 본다(spec: 범위 변경은 새 버전). 그래서 버전마다 `scope`를 본문에 둔다.
  - 산출물의 `ArtifactDivision`은 "승인본 범위 ∪ 열린 초안 범위"로 유지한다. 범위가 바뀌는 모든 명령(초안 저장·개정·
    승인·폐기)에서 다시 계산하므로, 목록·검색·⌘K가 초안 범위까지 같은 SQL 조건으로 판정한다. 승인본만 보는 주체에게는
    승인본 범위(승인 버전의 `scope`)로 한 번 더 거른다.
- Rationale: 001 FR-013 규칙을 부문마다 그대로 적용하므로 권한을 넓히지 않는다. 다른 영역(ADR·기준선)도 같은
  요구가 생길 가능성이 커서 커널에서 한 번 바꾼다.
- Alternatives considered: 원칙만 별도 범위 테이블을 두고 커널은 한 부문 유지 → 목록·검색·⌘K·참조 노출 판정이 두
  갈래가 되어 누락 위험이 크다. 부문마다 원칙을 복제 → 같은 원칙이 여러 ID를 가져 추적성(원칙 I)이 깨진다.
- 기록: ADR-0019 "산출물은 사업부문을 하나 이상 가진다".

## P2. 원칙 본문 구조

- Decision: 커널 `ArtifactVersion`의 칸을 이렇게 쓴다.
  - `title` = 원칙 이름(원칙 모듈이 120자로 좁힌다).
  - `summary` = 원칙 서술의 첫 문단에서 서식을 뺀 텍스트(최대 1000자, 자동 생성).
  - `body` = `principle@1` 스키마 `{ statement, rationale, implications, scope }`이다.
    - 세 항목은 마크다운 문자열이고 각각 최대 10,000자다.
    - `scope`는 `{ kind: 'common' } | { kind: 'divisions', codes: DivisionCode[] }`이다.
  - zod 스키마는 `packages/api-client`가 아니라 API 원칙 모듈 `domain/principle-body.ts`에 둔다.
- Rationale: 항목이 나뉘어 있어 AI가 "PRN-TA-0003@v2의 근거"처럼 항목 단위로 인용할 수 있다(FR-032, 원칙 VII).
- Alternatives considered: 마크다운 한 덩어리에 제목으로 구분 → 항목 단위 인용·필수 검사·비교가 어렵다.

## P3. 서식 입력과 렌더링

- Decision: 입력은 마크다운 텍스트 영역에 편집·미리보기 탭을 두고, 서식 도구 막대(제목·굵게·목록·링크·표·코드)를
  더한다. 렌더링은 `react-markdown` + `remark-gfm` + `rehype-sanitize`로 한다.
  - raw HTML은 끈다.
  - 이미지는 렌더링하지 않고 링크로 바꾼다(외부 리소스 차단, FR-007).
  - 링크는 `http(s)`만 허용하고 `rel="noopener noreferrer"`를 붙인다.
  - 인쇄·반출도 같은 렌더러를 쓴다.
- Rationale: 사용자가 처음부터 "마크다운 본문"을 요청했다. 저장 형식이 텍스트라 비교(P6)와 AI 입력이 단순하다.
  보이는 대로 편집하는(WYSIWYG) 에디터는 의존성이 크고, 마크다운으로 바꾸는 과정에서 서식이 손실될 수 있다.
- Alternatives considered: Tiptap/ProseMirror → 무겁고, 저장 형식(JSON)이 비교·검색에 불리하다.

## P4. 공동 편집, 편집자, 자기 승인 금지

- Decision: 원칙 모듈 테이블 `principle_version_editor(versionId, userId, firstSavedAt)`에 본문을 저장한 사람을 기록한다.
  - 기록은 커널 `editDraft` 성공 뒤 같은 트랜잭션에서 한다.
  - 원칙 `TransitionRule`이 승인·반려 시점에 행위자가 그 버전의 작성자·편집자가 아닌지 검사한다.
  - 검토자 후보 조회와 검토 요청도 같은 목록으로 거른다.
- 쓰기 권한은 원칙 모듈이 좁힌다. 아키텍트이면서 원칙의 영역과 같은 `architectArea`이고, 원칙 범위의 부문 하나 이상에
  그 역할이 있어야 한다. 커널 `canWrite`는 영역을 보지 않으므로, 원칙 모듈의 응용 서비스가 커널 호출 전에 확인한다.
- 동시 편집은 커널의 버전 낙관적 락(`If-Match`)으로 막고, 자동 저장도 같은 락을 쓴다(FR-006).
- 반려된 버전을 저장하면 원칙 모듈이 먼저 커널 `transition(rejected→draft)`을 부른 뒤 `editDraft`를 호출한다. 커널의
  "초안만 수정" 규칙은 그대로 둔다. 철회(`in_review→draft`)와 이 전이는 원칙 `TransitionRule`에서 허용한다.

## P5. 지정 검토자 전원 승인

- Decision: 원칙 모듈에 테이블 두 개를 둔다.
  - `principle_review_request`: `id`, `versionId`, `kind`(`approve`·`deprecate`), `status`(`open`·`approved`·`rejected`·
    `withdrawn`), `reason`, `replacementArtifactId`, `requestedBy`, `requestedAt`, `closedAt`
  - `principle_reviewer`: `(requestId, userId)`, `decision`(`pending`·`approved`·`rejected`), `comment`, `decidedAt`,
    `removedAt`(자격 상실)
- 흐름은 다음과 같다.
  1. 검토 요청 = 원칙 모듈이 요청 행을 만든다. 이어서 커널 `transition(draft→in_review)`과 `setParticipants(검토자)`를
     호출하고, 검토자마다 할 일 `principle_review`를 만든다.
  2. 검토자 승인 = 그 검토자의 결정만 기록하고 할 일을 완료한다. 남은 `pending`이 0이면 같은 트랜잭션에서 커널
     `transition(in_review→approved)`을 부른다. 이때 행위자는 마지막 승인자이며 커널 권한(`artifact.review`)이 통과한다.
  3. 반려 = 결정 기록, 요청 `rejected`, 커널 `transition(in_review→rejected, 사유)`, 남은 검토자 할 일 완료,
     작성자·편집자에게 할 일.
  4. 철회·재요청 = 이전 요청을 닫고 새 요청을 만든다. 승인은 요청에 묶여 있으므로 자연히 초기화된다(FR-009a).
- 커널 `TransitionRule`(PRN)은 다음을 확인한다.
  - `approved`로 가는 전이는 열린 요청의 검토자가 전원 승인했을 때만 허용한다.
  - 부문 덮개 조건(FR-009)을 확인한다.
  - 원칙 모듈을 거치지 않고 커널 API(`/artifacts/...`)로 PRN을 전이하려 하면 거부한다.
- 자격 상실은 이렇게 처리한다.
  - `RoleRevoked` 이벤트와 사용자 비활성화 이벤트를 원칙 모듈이 구독한다.
  - 열린 요청의 해당 검토자에 `removedAt`을 기록하고, 남은 검토자가 모두 승인했으면 바로 승인한다.
  - 남은 검토자가 0명이면 요청자에게 할 일 `principle_reviewer_needed`를 만든다.
- 폐기 요청도 같은 테이블(`kind = deprecate`)을 쓴다. 전원 승인 시 커널 `deprecate`를 부르고 대체 원칙을 기록한다.
- Alternatives considered: 커널에 다중 결재를 넣기 → 리뷰 영역의 결재선 요구가 아직 정해지지 않아 일반화가 이르다
  (헌장 V). 원칙 모듈에 두고, 리뷰 spec에서 공통화가 필요하면 그때 옮긴다.

## P6. 버전 비교

- Decision: 웹에서 `diff`(jsdiff)의 `diffWords`로 항목별 비교를 한다. 한국어 띄어쓰기 단위로 나뉘므로 충분하다.
  적용 범위는 부문 목록의 추가·제거로 보여 준다. API는 두 버전을 각각 돌려주고 비교 결과를 저장하지 않는다.
- Alternatives considered: 서버 비교 → 저장할 필요가 없고, 클라이언트 비교가 단순하다.

## P7. 댓글

- Decision: 댓글은 커널 공통 기능으로 만든다. 테이블은 `artifact_comment`이고 칸은 `id`, `versionId`, `parentId`,
  `authorId`, `body`(최대 4,000자, 마크다운), `resolvedBy`, `resolvedAt`, `createdAt`이다.
  - ADR·리뷰도 검토 댓글이 필요할 것이 확실해서 커널에 둔다.
  - 수정·삭제 API는 없다. 해결·다시 열기는 감사 이력에 남긴다.
  - 승인 이후 쓰기는 커널이 막는다.
  - 원칙 모듈은 "누가 댓글을 쓸 수 있는가"(그 버전을 볼 수 있는 해당 영역 아키텍트 + 지정 검토자)를 판정 함수로
    커널에 등록한다.
- Alternatives considered: 원칙 전용 테이블 → 영역마다 같은 테이블이 반복된다.

## P8. 카탈로그 순서

- Decision: 원칙 모듈 테이블 `principle(artifactId PK, catalogRank numeric, replacedByArtifactId)`에 순위를 둔다.
  - 순서 변경 API는 "X를 Y 뒤로 옮긴다"만 받는다(`after`가 null이면 맨 앞).
  - 새 순위는 Y와 그 다음 항목 순위의 중간값으로 정한다. 보이지 않는 원칙의 순위는 건드리지 않으므로 상대 위치가
    유지된다.
  - 간격이 1e-9보다 작아지면 영역 전체를 다시 번호 매긴다.
  - 처음 승인되면 영역 최댓값 + 1을 받는다.
  - 순서는 메타데이터이므로 감사 이력에 이동 전후 이웃을 남긴다.
- UI는 `@dnd-kit/sortable`로 끌기와 키보드(스페이스로 잡고 화살표로 이동)를 지원한다.
- Alternatives considered: 정수 순번 전체 재작성 → 보이지 않는 원칙의 위치를 클라이언트가 알 수 없어 FR-027a를
  어긴다.

## P9. 인쇄·PDF 반출

- Decision: 인쇄 전용 화면(`/principles/catalog/print`, `/principles/{code}/print`)에서 브라우저 인쇄로 PDF를 만든다.
  - 화면을 열 때 서버에 `POST /principles/exports`로 범위를 보낸다. 서버는 반출 권한을 확인하고 감사 기록을 남긴 뒤
    반출 번호·반출자·시각을 돌려준다.
  - 화면은 이 값을 머리·바닥 워터마크로 찍은 다음에만 내용을 그린다.
  - 권한이 없으면 403이고 내용을 돌려주지 않는다.
- Rationale: 원칙 II(반출 워터마크·감사)를 만족하면서 서버리스 함수에서 헤드리스 브라우저를 돌리지 않는다(헌장 V,
  함수 시간 제한).
- Alternatives considered: 서버 PDF 생성(Chromium) → 함수 크기·시간 제한에 걸리고 운영 부담이 크다.
- 한계: 사용자가 화면 캡처로 워터마크 없는 사본을 만드는 것은 막지 못한다. 기록은 반출 시도 단위로 남긴다.

## P10. 본문 검색

- Decision: 커널 `Artifact`에 `searchText`(최신 버전의 제목·요약·본문 평문)와 `approvedText`(승인본)를 추가하고,
  `pg_trgm` GIN 인덱스를 둔다. 영역 모듈이 본문 → 평문 변환 함수를 등록한다. 검색은 기존 제목 검색과 같은 권한
  분기(초안을 볼 수 있으면 `searchText`, 아니면 `approvedText`)를 쓴다.
- Rationale: 300개 × 3항목 × 10,000자 규모에서는 trigram 검색으로 1초 안에 충분하다(SC-005). 별도 검색 엔진은 쓰지
  않는다(헌장 V).

## P11. 자동 저장

- Decision: 웹에서 입력이 멈추고 1.5초 뒤 `PATCH`를 보내고, 창을 닫기 전에도 한 번 보낸다. 요청에는 `If-Match`로 버전
  락을 붙인다.
  - 409면 자동 저장을 멈추고 "다른 변경이 먼저 저장됨" 대화상자를 연다. 대화상자는 최신 내용과 내 변경을 항목별로
    비교해 보여 주고 다시 적용할 수 있게 한다.
  - 감사는 버전·편집자마다 첫 저장(`principle.draft_edited`)과 검토 요청 시점의 본문 해시만 남긴다. 저장할 때마다
    남기지 않는다(FR-031).

## P12. 할 일·알림 종류

| kind | 받는 사람 | 생성 | 완료 |
| --- | --- | --- | --- |
| `principle_review` | 지정 검토자 | 검토·폐기 요청 | 본인 결정, 반려, 철회, 자격 상실 |
| `principle_rejected` | 작성자·편집자 | 반려 | 재요청 |
| `principle_reviewer_needed` | 요청자 | 남은 검토자 0명 | 검토자 추가, 철회 |
| `needs_review` | 참조 산출물 담당자 | 001 이벤트(개정 승인·폐기) | 001 재검토 완료 |

알림은 할 일과 함께 보내고, 승인·댓글은 알림만 보낸다.
