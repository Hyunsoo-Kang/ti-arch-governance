# 거버넌스 카탈로그 계약 (009)

A2UI v1.0 카탈로그 하나: `catalogId = "https://tig.local/a2ui/governance/v1"`(가리키기용 식별자, 네트워크로 열지 않음), `protocolVersion = "1.0"`.
화면은 이 카탈로그 **하나만** 쓴다(기본 카탈로그 컴포넌트를 섞지 않는다). 컴포넌트 객체는 A2UI v1.0 모양(`id`, `component`, 속성)이고 인접 목록으로
나열하며 `id: "root"`가 하나 있어야 한다. id는 `^[A-Za-z_][A-Za-z0-9_]{0,40}$`.

## 데이터 모델(화면이 가리킬 수 있는 유일한 내용, data-model.md AdviceSurfaceData)

```text
/summary            검증된 요약
/scopeNote          근거 부족 안내(있을 때)
/stats              { total, verified, removed, rate }
/claims/{key}       검증된 주장(007 StoredClaim + section). key 예: P-1, T-2, D-1, S-3, R-1
/sections/{name}    구역별 주장 key 목록(principles·technologies·decisions·similar·risks)
```

AI는 내용을 경로(`claims`: 주장 key 배열, 또는 `{ "@path": "/summary" }`)로만 가리킨다.

## 컴포넌트

| component | 속성 | 규칙 |
| --- | --- | --- |
| `Column` / `Row` | `children: id[]`, `gap?: "sm"\|"md"\|"lg"`, (Row) `wrap?: boolean` | 배치 |
| `Tabs` | `tabs: { title: Label, child: id }[]` (2~5) | 배치 |
| `Section` | `title: Label`, `child: id`, `emphasis?: "primary"\|"default"\|"subtle"`, `tone?: "neutral"\|"info"\|"warning"\|"danger"` | 모든 내용 블록은 Section 안에 둔다(제목 없는 구획 방지) |
| `Summary` | `text: { "@path": "/summary" }` | 경로 고정 |
| `ScopeNote` | `text: { "@path": "/scopeNote" }` | 값 없으면 그리지 않음 |
| `VerifiedDial` | `stats: { "@path": "/stats" }` | |
| `ClaimList` | `claims: key[]`, `variant?: "list"\|"cards"\|"compact"` | key는 데이터 모델에 있어야 함 |
| `TechVerdictTable` | `claims: key[]` | technologies 구역 key만 |
| `AlternativesCompare` | `claims: key[]` | `stance=avoid` 또는 기준선 금지·퇴출인 technologies key만. 대체 기술은 시스템 판정의 successors |
| `DecisionList` | `claims: key[]` | decisions 구역 key |
| `SimilarList` | `claims: key[]` | similar 구역 key |
| `RiskTable` | `claims: key[]`, `showQuestions?: boolean` | risks 구역 key |
| `Highlight` | `text: Label`, `claim: key`, `tone?: "info"\|"warning"\|"danger"` | 강조 문구 + 가리키는 주장(검증된 주장 본문이 함께 보임) |
| `ActionBar` | `children: id[]` | Button만 |
| `Button` | `label: Label`, `variant?: "primary"\|"default"`, `action: { "event": { "name": ActionName, "context": { "claims"?: key[] } } }` | |
| `Divider` | — | |

`RemainingClaims`(나머지 항목)는 시스템만 붙인다(AI가 내면 버림).

## Label(AI가 쓰는 글)

- 1~40자, 줄바꿈 없음.
- 숫자(0-9), 인용 형식(`[A-Z]{3}-…@v\d`), `⟦`·`⟧`, URL, 이 권고 technologies의 기술 이름을 담으면 버린다(검증 안 된 사실을 글로 쓰지 못하게, FR-004).
- 버린 Label이 Section·Tabs 제목이면 시스템 기본 제목(구역 이름)으로 바꾼다.

## ActionName(허용 목록, FR-013)

| name | 하는 일(사람 확인 흐름) | 권한 |
| --- | --- | --- |
| `open_adr_draft` | 007 ADR 초안 미리보기, `context.claims` 미리 선택 | `adr.create` 또는 `adr.propose` |
| `add_ground` | 007 근거로 넣기 대화상자, `context.claims`의 인용 | 리뷰·ADR 초안 편집 권한(대화상자에서 고름) |
| `regenerate` | 다시 생성 확인 | 요청자 |
| `feedback` | 평가 영역으로 이동 | 요청자 |

인용 칩 열기는 버튼이 아니라 칩 자체 링크다(이 시스템 안 산출물 화면만, FR-008).

## 한도와 검사 순서(FR-005)

1. 메시지 형식(`version: "1.0"`, 알려진 메시지)
2. 컴포넌트 수 ≤ 200, root에서 깊이 ≤ 8, id 중복 없음, 참조된 id 존재, 순환 없음
3. 컴포넌트·속성이 카탈로그에 있음(모르는 속성은 버리고 컴포넌트는 남김)
4. 주장 key·경로가 데이터 모델에 있고 컴포넌트 종류와 구역이 맞음
5. Label 규칙, ActionName 허용 목록, 사용자 권한
6. 같은 주장은 처음 나온 곳에만
7. 나머지 주장 → `RemainingClaims` 구획 추가
8. 남은 것이 비었거나 root가 없으면 기본 배치

버린 것은 사유(`unknown_component`·`unknown_property`·`bad_reference`·`bad_claim`·`bad_label`·`bad_action`·`forbidden_action`·
`duplicate_claim`·`limit`)별로 센다.
