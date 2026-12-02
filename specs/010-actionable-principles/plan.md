# Implementation Plan: 실행형 원칙 (Actionable Principles)

**Branch**: `010-actionable-principles` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

## Summary

원칙 본문에 새 판 `principle@2`(실행형)를 더한다. 버전마다 `body_schema`가 있으므로 기존 `principle@1` 승인본은 그대로 두고, 새 원칙·새 버전은 `@2`로
만든다. `@1`의 새 버전은 내용을 옮긴 `@2` 초안으로 시작한다. 화면(상세·편집기·카탈로그·인쇄·비교)은 두 판을 모두 그리고, 검색·요약·AI 근거는 두 판의
글을 모두 쓴다. 시연 원칙 12개는 `@2`의 실제 내용으로 다시 만든다.

## Technical Context

TypeScript strict, NestJS·Next.js·Prisma(001~009와 같음). 새 의존성·마이그레이션 없음(커널 `artifact_version.body_schema` 사용).
테스트: 본문 판별·검증·변환 단위, 원칙 통합(작성·검토 요청 검증·@1→@2 새 버전·검색), E2E(새 형식 작성 → 승인 → 상세), 007~009 회귀.

## Constitution Check

| 원칙 | 판정 | 근거 |
| --- | --- | --- |
| I 불변 | 통과 | `@1` 승인본을 바꾸지 않음. 새 형식은 새 버전으로만 |
| III 계약 | 통과 | 버전 본문 DTO에 `@2` 모양 추가(oneOf, 판별자 bodySchema), 웹 생성 타입 |
| IV 테스트 | 통과 | 판별·검증·변환 단위, 통합, E2E |
| V 단순성 | 통과 | DB 변경 없음, 판 2개를 판별 함수 하나로 |
| VI 접근성 | 통과 | 한다/하지 않는다는 아이콘+글자, 구역 제목 |

## Project Structure

```text
apps/api/src/modules/principles/domain/principle-body.ts (+spec)   # @1·@2 스키마, parseBody(schema), requireComplete, fromV1, plainTextOf, summaryOf
apps/api/src/modules/principles/application/*                      # 작성·새 버전(@1→@2)·뷰·카탈로그·검색 텍스트
apps/api/src/modules/principles/presentation/dto/*                 # 본문 DTO @2
apps/api/scripts/seed-principles.ts                                # 시연 12개 @2 실제 내용
apps/api/test/integration/principles*.int.spec.ts                  # @2 작성·검증·@1 새 버전
apps/web/src/features/principles/                                  # 상세 본문·편집기(목록 입력)·카탈로그 읽기·인쇄·비교
apps/web/src/app/(shell)/principles/[code]/page.tsx, compare/page.tsx
apps/web/e2e/principles.spec.ts                                    # 새 형식 흐름
```

## 구현(에이전트 병렬)

1. 계약 먼저(직접): `principle@2` 도메인 스키마·DTO → openapi·api-client 재생성
2. API 에이전트: 검증·변환·새 버전·검색/요약·AI digest 확인·시연 데이터·통합 테스트
3. 웹 에이전트: 상세 본문(실행형 디자인)·편집기·카탈로그·인쇄·비교·E2E
4. 합치기: 전체 회귀
