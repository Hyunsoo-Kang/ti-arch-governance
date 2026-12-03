# Implementation Plan: 빈 상태 화면 (Empty States)

**Branch**: `019-empty-states` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

## Summary

웹만 바꾼다. 공용 `EmptyState`(+ `EmptyRow`, `ClearFiltersButton`)와 선 그림 4종을 `shared/ui`에 두고, 녹아듦 수식과 훅은
`shared/ui/motion/melt.ts`에 둔다. 표·목록의 빈 상태를 이 컴포넌트로 바꾸고, 촘촘한 패널은 `compact`로 바꾼다.
Goo morph는 designbookmark 원본을 복사하지 않고 동작 설명(수식·필터 값)만 보고 새로 구현한다(ADR-0018).

## Technical Context

TypeScript strict, Next.js App Router, Tailwind 토큰(`globals.css`·`tokens.css`), lucide 아이콘(compact).
새 의존성·API·마이그레이션 없음. 모션은 rAF 한 번 재생, 기존 `prefersReducedMotion`·`clamp01`·`STAGGER_MS`(45ms) 재사용.
`SpringyInput`은 값이 바깥에서 바뀌어도(조건 지우기) 글자 층을 다시 맞춘다.

## Constitution Check

| 원칙 | 판정 | 근거 |
| --- | --- | --- |
| I 불변 이력 | 해당 없음 | 화면 표시만 바꾼다 |
| II 접근 통제 | 해당 없음 | 권한·데이터 경로 변경 없음 |
| III 계약 | 통과 | API·생성 타입 변경 없음 |
| IV 테스트 | 통과 | 모션 수식·조건 판정 단위 테스트, 기존 E2E(빈 상태 문구 단언) 그대로 통과 |
| V 단순성 | 통과 | 컴포넌트 1개 + 그림 4개 + 훅 1개. 목록마다의 필터 판정은 기본값 비교 함수 하나로 |
| VI 접근성 | 통과 | 그림 `aria-hidden`, 문구는 실제 글자, 대비는 토큰(AA), 단추는 기존 `Button`, 동작 줄이기 존중 |
| ADR-0018 | 통과 | designbookmark 원본 미복사, 동작만 재구현 |

## Project Structure

```text
apps/web/src/shared/ui/empty-state.tsx            # EmptyState · EmptyRow · ClearFiltersButton
apps/web/src/shared/ui/empty-illustrations.tsx    # filtered · empty · done · error 선 그림
apps/web/src/shared/ui/motion/melt.ts(.spec.ts)   # smoothstep · meltProgress · meltFrame · useMeltIn
apps/web/src/shared/lib/list-filters.ts(.spec.ts) # hasFilters(쪽 번호 제외 기본값 비교)
apps/web/src/shared/ui/motion/springy-input.tsx   # 바깥 값 변경 동기화
apps/web/src/features/**                          # 목록·표·패널 빈 상태 교체
apps/web/src/messages/ko.json                     # emptyState.*, baselines.radar.emptyHint
```
