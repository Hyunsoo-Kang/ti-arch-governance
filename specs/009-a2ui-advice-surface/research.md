# Research: AI가 구성하는 권고 결과 화면 (009)

## R1. A2UI 판과 범위

- **Decision**: A2UI **v1.0**(2026-06-08 갱신, Current, Apache-2.0)의 메시지 모양을 따른다. 쓰는 메시지는 `createSurface`·`updateComponents`·
  `updateDataModel` 세 개와 렌더러 → 호스트 `action`. 컴포넌트는 인접 목록(`id`·`component`·속성, `root` 하나), 데이터 바인딩은 `{"@path": …}`,
  동작은 `{"event": {name, context}}`. 카탈로그는 거버넌스 카탈로그 하나(contracts/governance-catalog.md).
- **Rationale**: 사용자가 지정한 표준. 인접 목록·경로 바인딩은 "AI는 배치만, 내용은 검증 데이터"라는 혼합 방식(spec 결정)과 그대로 맞는다.
- **범위 밖**: 기본 카탈로그(입력 컴포넌트 포함), 함수 호출(`@call`·`callRendererFunction`), 흘림 전송 규격(AG-UI·A2A). 저장된 메시지 묶음을 권고
  조회 응답에 싣는다.

## R2. 렌더러: 공식 `@a2ui/react` 대신 자체 렌더러

- **Decision**: 같은 v1.0 메시지를 읽는 **작은 자체 React 렌더러**를 `features/advisor/surface/`에 둔다. 컴포넌트 구현은 우리 디자인 토큰·움직임을
  쓰는 React 컴포넌트 15개 남짓.
- **Rationale**(2026-12-02 평가, scratchpad 스모크 컴파일 확인):
  - `@a2ui/react` 0.17.0은 1.0 전이라 1~3주마다 깨지는 변경이 있다(0.13~0.17 모두 BREAKING 항목).
  - Next.js 서버 렌더 문제(#2080 열림: `useSyncExternalStore`에 `getServerSnapshot` 없음) → `ssr:false` 필요.
  - 우리 카탈로그만 써도 Lit·zod v3를 늘 끌어온다(우리는 zod 4.6.7). 기본 카탈로그 컴포넌트는 Lit 요소라 Tailwind로 다시 꾸미기 어렵다.
  - v1.0 `Dynamic*` 속성 타입이 `any`로 풀린다(헌장 `any` 금지와 충돌).
  - 우리 화면은 읽기·버튼 전용이고 카탈로그가 작아 자체 구현 비용이 작다(메시지 3종, 경로 해석, 자식 그리기).
- **Alternatives**: 공식 렌더러 + 우리 React 카탈로그(위 이유로 기각, 1.0 안정판이 나오면 ADR-0026 재검토). Lit 렌더러(React 앱에 맞지 않음).

## R3. 배치 만들기

- **Decision**: 007 조사·검증·저장이 끝난 뒤 **배치 호출 한 번**을 더 한다. `AdvisorModel.run`에 제출 도구 `submit_layout` 하나만 주고(조회 도구 없음,
  `maxToolCalls` 1, 20초) 결과를 받는다.
  - 입력: 요구사항 성격 요약(가린 요구사항 앞 1,000자), 검증된 주장 목록(key·구역·주장 앞 80자·stance·기준선 판정·grounded·인용 수), 카탈로그 지시문.
    새 거버넌스 데이터를 보내지 않는다(이미 같은 요청에서 보낸 것의 요약, FR-009).
  - 제출 스키마는 느슨하게(컴포넌트 = `id`·`component` + 임의 속성) 받고, 엄격한 검사는 R4가 한다. 모델이 사소한 속성 하나 틀려 전체를 잃지 않게 한다.
  - 실패·시간 초과·설정 끔 → 기본 배치(fallback) 저장, 권고는 완료 그대로(FR-011).
- **Rationale**: 조사 중에 배치까지 내게 하면 제출 스키마가 커져 조사 품질이 떨어지고, 검증 전 데이터로 배치를 짜게 된다. 검증 뒤 한 번이 단순하고 안전하다.

## R4. 검사기(sanitizer)와 기본 배치

- **Decision**: `advisor/domain/surface/`에 순수 함수 두 개.
  - `sanitizeLayout(components, data, ctx)`: contracts/governance-catalog.md "검사 순서" 1~8. 결과 `{ components, dropped: Record<Reason, number>,
    fallback }`. 단위 테스트로 사유마다 하나 이상.
  - `defaultLayout(data)`: 007 다섯 구역 순서(요약·확인률 → 원칙 → 기술 판정표 → 참고 결정 → 유사 → 리스크)를 같은 카탈로그로 만든다.
  - 동작 버튼의 권한 거르기는 **보는 사람** 기준이라 저장 때가 아니라 조회 때 한다(`forViewer(components, subject)`).
- **Rationale**: 결정적·테스트 가능(헌장 IV). 기본 배치도 같은 렌더러로 그려 화면이 두 벌이 되지 않는다.

## R5. 데이터 모델은 조회 때 만든다

- **Decision**: 화면 데이터(`AdviceSurfaceData`)는 저장하지 않고 007 권고 조회 결과에서 만든다. 저장은 검사된 components만.
- **Rationale**: 007 조회는 이미 질문자 권한·영업 결과 수준·지금 볼 수 없게 된 인용 가림을 처리한다. 화면이 같은 결과를 쓰면 권한 변화가 바로 반영되고
  검증 데이터가 두 벌이 되지 않는다.

## R6. 타입과 계약

- **Decision**: 화면 응답은 OpenAPI DTO(컴포넌트 종류별 DTO의 `oneOf`, 판별자 `component`)로 정의하고 웹은 생성 타입을 쓴다. 공용 TS 패키지를 새로 만들지
  않는다(API는 워크스페이스 TS 원본을 실행 때 읽지 않아 배포 빌드 위험).
- 웹 렌더러는 서버 검사를 믿되, 모르는 `component`·빠진 자식은 조용히 건너뛴다(A2UI의 "없는 참조는 자리표시" 원칙을 단순화).

## R7. 동작 연결

- **Decision**: 렌더러의 `onAction(name, context)`를 결과 화면이 받아 007의 기존 흐름에 잇는다: `open_adr_draft` → `AdrDraftDialog`(선택 주장
  미리 체크), `add_ground` → 007 근거 추가 흐름, `regenerate` → 다시 생성 확인, `feedback` → 평가 영역으로 스크롤. 서버로 `action`을 보내지 않는다
  (기록 변경은 007 API + 사람 확인).

## R8. 테스트·각본

- 각본 모델(007 R14)에 `submit_layout` 각본 추가: `default`(기술 중심 → 판정표 먼저), `bad-layout`(카탈로그 밖·없는 주장·자유 글·금지 동작·외부 링크
  섞기), `layout-down`(배치 실패). 통합 테스트는 사유별 dropped 수와 fallback, SC-002·SC-003(모든 주장 정확히 한 번)을 확인한다.

## R9. 기록

- ADR-0026 "권고 결과 화면은 A2UI v1.0 + 자체 렌더러 + 거버넌스 카탈로그"(R2 평가 근거와 재검토 조건 포함).
