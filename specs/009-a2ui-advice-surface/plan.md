# Implementation Plan: AI가 구성하는 권고 결과 화면 (A2UI Advice Surface)

**Branch**: `009-a2ui-advice-surface` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

## Summary

007 권고 결과를 A2UI v1.0 화면으로 바꾼다. 내용은 지금처럼 시스템이 검증한 권고(`advice@1`)이고, AI는 검증이 끝난 뒤 한 번 더 불려 **거버넌스
카탈로그**에서 컴포넌트를 골라 배치·강조만 정한다. 시스템이 배치를 검사(카탈로그·경로·자유 글·동작·크기)하고, 빠진 주장은 "나머지 항목"으로 붙이며,
쓸 수 없으면 기본 배치로 떨어진다. 웹은 공식 렌더러 대신 같은 v1.0 메시지를 읽는 작은 자체 렌더러로 그린다(research R2).

## Technical Context

**Language/Version**: TypeScript 6.0 strict, Node.js 22 (001~008과 같음)

**Primary Dependencies**: 새 의존성 없음. A2UI는 규격만 따르고 패키지를 들이지 않는다(R2).

**Storage**: 마이그레이션 `0028_advice_surface`: `ai_advice_surface`, `ai_settings.layout_enabled`([data-model.md](data-model.md)).

**Testing**:

- Vitest 단위(api): `sanitizeLayout` 사유별, `defaultLayout`, 모든 주장 정확히 한 번(SC-002·003), `forViewer` 권한 거르기, Label 규칙
- Vitest 단위(web): 경로 해석, 인접 목록 → 트리, 모르는 컴포넌트 건너뛰기
- Testcontainers 통합: 배치 저장·fallback 사유·dropped 수·영업 결과 수준·설정 끔·009 전 권고(surface null → 기본)·감사
- Playwright + axe E2E(각본): 기술 중심 권고 → 판정표 먼저, 보기 전환, `open_adr_draft` 버튼 → 미리보기, 다시 열어도 같은 배치

**Target Platform**: Vercel Pro, api 함수 300초(배치 호출 20초 한도).

**Performance Goals**: 배치 호출이 권고 완료를 20초 넘게 늘리지 않음(SC-004). 결과 화면 렌더는 기존과 같은 수준.

**Constraints**: AI는 내용을 쓰지 않는다(Label 40자, 숫자·인용·기술 이름 금지). 화면 데이터는 조회 때 007 결과로 만든다(R5). 기록 변경은 007 흐름만(R7).

**Scale/Scope**: 권고당 컴포넌트 ≤ 200. 화면 1개(권고 결과) + 설정 1칸 + 현황 1묶음.

## Constitution Check

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 배치는 권고와 1:1 고정 저장, 다시 열 때 재생성 없음. 다시 생성은 새 권고(007) |
| II 보안·접근 통제 | 통과 | 화면 데이터 = 007 조회 결과(권한·영업·가림 반영). 동작 버튼은 보는 사람 권한으로 거름. 외부 링크 없음 |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml)(surface DTO, 컴포넌트 oneOf), [contracts/governance-catalog.md](contracts/governance-catalog.md). 웹은 생성 타입 |
| IV 테스트 규율 | 통과 | 검사기·기본 배치 단위, 각본으로 배치 흐름 통합(나쁜 배치 포함), E2E + axe |
| V 단순성 | 통과 | 새 의존성 없음, 자체 렌더러는 메시지 3종·경로 해석만. 화면 데이터 저장 안 함 |
| VI 한국어·접근성 | 통과 | 모든 구획 제목(없으면 기본 제목), 판정 글자, 읽기 순서 = 배치 순서, 움직임 줄이기 |
| VII AI 원칙 | 통과 | AI는 검증된 내용의 배치만. 자유 글 차단. 반영은 사람 확인 |
| 서버리스 | 통과 | 배치는 007 백그라운드 실행 안에서 한 번 더 호출 |
| 기술 결정 기록 | 통과 | ADR-0026 |

## Project Structure

```text
docs/adr/0026-a2ui-advice-surface.md

apps/api/
├── prisma/schema/advisor.prisma            # AiAdviceSurface, AiSettings.layoutEnabled
├── prisma/migrations/0028_advice_surface
└── src/modules/advisor/
    ├── domain/surface/
    │   ├── catalog.ts                      # 카탈로그 상수(컴포넌트·속성·ActionName·Label 규칙·한도)
    │   ├── sanitize.ts (+spec)             # sanitizeLayout
    │   ├── default-layout.ts (+spec)       # defaultLayout
    │   └── view.ts (+spec)                 # AdviceSurfaceData 만들기, forViewer, 메시지 묶음
    ├── application/
    │   ├── layout-runner.ts                # 배치 호출(submit_layout)·검사·저장·감사
    │   ├── prompts.ts                      # LAYOUT_INSTRUCTIONS(l1)
    │   ├── agent-runner.ts                 # 권고 완료 뒤 layout-runner 호출
    │   ├── request.queries.ts              # detail에 surface
    │   ├── settings.service.ts, metrics.ts # layoutEnabled, 배치 지표
    ├── infrastructure/scripted-scenarios.ts # submit_layout 각본
    └── presentation/dto/surface.dto.ts     # 화면 DTO
apps/api/test/integration/advice-surface.int.spec.ts

apps/web/src/features/advisor/
├── surface/
│   ├── a2ui.ts (+spec)                     # 메시지 → 표면 상태(인접 목록·경로 해석)
│   ├── surface-renderer.tsx                # 자체 렌더러(root부터 그리기, onAction)
│   └── components/*.tsx                    # 카탈로그 구현(Section·ClaimList·TechVerdictTable·AlternativesCompare·RiskTable·Highlight·…)
├── request-view.tsx                        # AI 배치 ↔ 기본 보기, 동작 연결
├── settings-form.tsx, metrics-view.tsx
apps/web/e2e/advice-surface.spec.ts
```

## 구현 순서(에이전트 병렬)

1. 계약 먼저(직접): 마이그레이션 0028, Prisma, 화면 DTO, 카탈로그 상수, openapi·api-client 재생성 → 이후 API·웹이 서로 기다리지 않는다.
2. 병렬
   - **API 에이전트**: 검사기·기본 배치·view(단위 테스트) → layout-runner·각본·조회·설정·지표 → 통합 테스트
   - **웹 렌더러 에이전트**: a2ui.ts(단위) → 렌더러·카탈로그 컴포넌트(움직임·토큰) → 결과 화면 전환·동작 연결
   - **문서 에이전트**: ADR-0026, quickstart
3. 합치기(직접): 실제 Claude 스모크로 배치 품질 확인, E2E, 전체 회귀

## Complexity Tracking

| 추가 복잡도 | 필요한 이유 | 더 단순한 대안을 버린 이유 |
| --- | --- | --- |
| 배치용 AI 호출 1회 추가 | 사용자가 "AI가 화면을 구성"하는 A2UI 방식을 택함(혼합) | 고정 화면만 A2UI로 전달: 사용자가 기각 |
| 자체 A2UI 렌더러 | 공식 렌더러 1.0 전·SSR 버그·Lit/zod3·`any` 타입(R2) | 공식 렌더러: 1~3주마다 깨지는 변경, 헌장 `any` 금지와 충돌 |
| 배치 검사기 | AI가 화면을 짜도 검증 안 된 글이 나오지 않게(SC-002) | 프롬프트로만 막기: 헌장 VII상 시스템 검증 필요 |
