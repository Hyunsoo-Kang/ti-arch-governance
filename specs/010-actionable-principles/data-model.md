# Data Model: 실행형 원칙 (010)

DB 변경 없음. `artifact_version.body_schema`가 `principle@1` 또는 `principle@2`이고 `body`(jsonb) 모양이 판마다 다르다.

## PrincipleBodyV2 (`principle@2`)

| 필드 | 타입 | 규칙(검토 요청 시) |
| --- | --- | --- |
| statement | string ≤ 300 | 필수. 원칙 한두 문장 |
| problem | string ≤ 1000 | 필수. 해결하는 문제 |
| benefits | string[] ≤ 12, 항목 ≤ 300 | 1개 이상 |
| dos | string[] ≤ 12, 항목 ≤ 300 | 1개 이상(이렇게 한다) |
| donts | string[] ≤ 12, 항목 ≤ 300 | 선택(이렇게 하지 않는다) |
| checks | string[] ≤ 12, 항목 ≤ 300 | 1개 이상(준수 확인 질문) |
| exceptions | { conditions: string ≤ 1000, process: string ≤ 500 } | 선택. 비우면 "예외 없음" |
| impacts | { organization: string ≤ 600, technology: string ≤ 600, cost: string ≤ 600 } | 하나 이상 |
| scope | `@1`과 같음 | 필수 |

- 저장 단계(초안)에서는 길이·모양만 검사하고, 필수는 검토 요청 때 검사한다(`@1`과 같은 방식).
- 목록 항목의 앞뒤 공백은 지우고 빈 항목은 버린다.

## PrincipleBodyV1 (`principle@1`, 기존)

`statement`·`rationale`·`implications`(각 ≤ 10,000)·`scope`. 읽기 전용(새로 만들지 않음).

## @1 → @2 변환(새 버전 초안)

| @2 | @1에서 |
| --- | --- |
| statement | statement 첫 문단(300자로 자름) |
| problem | rationale(1000자로 자름) |
| dos | implications의 줄(목록 기호 제거, 빈 줄 제외, 12개·300자) |
| 나머지 | 빈 값 |

## 파생 값

- `plainTextOf(@2)`: 모든 구역 글을 이은 검색 텍스트
- `summaryOf(@2)`: statement
- AI 근거 조회(007 `get_artifact`)는 본문을 그대로 요약해 보내므로 `@2` 구역 이름이 그대로 전달된다
