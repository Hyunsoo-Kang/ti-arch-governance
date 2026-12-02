# Data Model: AI가 구성하는 권고 결과 화면 (009)

마이그레이션 `0028_advice_surface` 하나. 화면 **배치**만 저장하고, 화면 **내용**(A2UI 데이터 모델)은 열 때마다 007 권고 조회 결과(질문자 권한·영업 결과
수준·지금 볼 수 없게 된 인용 가림이 반영된 것)에서 만든다. 그래서 권한이 바뀌어도 화면은 권한을 따른다.

## AiAdviceSurface (`ai_advice_surface`)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| requestId | uuid PK → ai_request | 권고 1:1. 완료된 advice 요청만 |
| catalogId | varchar(120) | `https://tig.local/a2ui/governance/v1` |
| catalogVersion | varchar(20) | 카탈로그 코드 판(예 `1.0.0`). 렌더러가 모르는 판이면 기본 배치 |
| components | jsonb | 검사를 통과한 A2UI v1.0 컴포넌트 배열(인접 목록, `root` 포함, `RemainingClaims` 포함) |
| fallback | bool | 기본 배치로 떨어졌는지(FR-007·FR-011·FR-016) |
| fallbackReason | enum `disabled`·`empty`·`invalid`·`timeout`·`provider_error`? | fallback일 때(`legacy`는 저장하지 않고 조회 때만 쓴다) |
| componentCount | int ≥ 0 | |
| dropped | jsonb | 사유별 버린 수(contracts/governance-catalog.md 사유 목록) |
| layoutMs | int ≥ 0 | 배치 AI 호출 시간 |
| provider / model | enum? / varchar(80)? | 배치를 만든 제공자·모델 |
| promptVersion | varchar(20) | 배치 지시문 판(`l1`부터) |
| createdAt | timestamptz | |

- CHECK `component_count <= 200`, `fallback = (fallback_reason is not null)`
- fallback이면 `components`는 빈 배열이고 화면은 기본 배치를 그린다(기본 배치는 저장하지 않고 같은 코드가 만든다).

## AiSettings (`ai_settings`, 007·008 확장)

| 새 필드 | 타입 | 규칙 |
| --- | --- | --- |
| layoutEnabled | bool | 기본 true(FR-016). `If-Match`·감사 전후 값에 포함 |

## 화면 데이터 모델(저장 안 함) — AdviceSurfaceData

```ts
interface AdviceSurfaceData {
  summary: string
  scopeNote: string | null
  stats: { total: number; verified: number; removed: number; rate: number | null }
  claims: Record<string, StoredClaimView & { section: Section }>   // 007 화면 모양(인용 판정·기준선 판정·근거 없음 포함)
  sections: Record<Section, string[]>                               // 구역별 주장 key 순서
}
```

## 권고 조회 응답(007 확장)

| 필드 | 규칙 |
| --- | --- |
| surface | `{ catalogId, catalogVersion, messages: A2uiMessage[], fallback, fallbackReason }`. 완료된 권고면 늘 있다(009 전 권고는 `fallbackReason: legacy` 기본 배치). 초안 점검·미완료는 null |

`messages`는 `createSurface`(surfaceId=`advice-{id}`, catalogId) → `updateComponents`(저장된 components, 동작 버튼은 보는 사람 권한으로 다시 거름) →
`updateDataModel`(path `/`, value AdviceSurfaceData) 세 개. fallback이면 기본 배치 components를 담는다.
