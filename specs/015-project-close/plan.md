# Implementation Plan: 프로젝트 종료·다시 진행 (Project Close)

**Branch**: `015-project-close` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

## Summary

API는 바꾸지 않는다. `PATCH /projects/{id}`가 이미 `status`(진행·종료)를 DTO로 검증하고, 관리 권한·If-Match(409)·감사 전후 값을 적용한다.
빠져 있던 것은 화면과 그 동작을 묶는 테스트다. 상세 머리에 상태 변경 단추와 확인 대화상자를 더하고, 통합·E2E 테스트로 고정한다.

## Technical Context

TypeScript strict, NestJS·Next.js·Prisma(012와 같음). 새 의존성·마이그레이션·DTO 변경 없음(OpenAPI 그대로, `openapi:check`로 확인).
테스트: 프로젝트 통합(종료·다시 진행·인가 실패·409·필터), E2E(종료 → 종료 필터 → 다시 진행), 012 회귀.

## Constitution Check

| 원칙 | 판정 | 근거 |
| --- | --- | --- |
| I 불변 이력 | 통과 | 삭제 없이 상태로 종료. 감사 `project.updated` 전후 값(통합 테스트로 확인) |
| II 접근 통제 | 통과 | 서버 `canManageProject`가 강제(403·404). 단추 숨김은 보조일 뿐 |
| III 계약 | 통과 | 기존 DTO(`status` enum, 정의되지 않은 값 400). 웹은 생성 타입 `ProjectStatus`만 사용 |
| IV 테스트 | 통과 | 새 도메인 규칙 없음(종료 효과는 기존 단위 테스트 `health.spec`·`artifact-project.spec`). 통합·E2E 추가 |
| V 단순성 | 통과 | 새 엔드포인트 없이 기존 PATCH 재사용. 대화상자 1개 |
| VI 접근성 | 통과 | 대화상자 제목·설명 연결, 아이콘+글자, axe 검사 |
| 낙관적 락 | 통과 | If-Match 필수, 어긋나면 409 |

## Project Structure

```text
apps/api/test/integration/projects.int.spec.ts               # 종료·다시 진행 케이스
apps/web/src/features/projects/queries.ts                    # useSetProjectStatus(목록·고르기 캐시 무효화)
apps/web/src/features/projects/detail/status-dialog.tsx      # 단추 + 확인 대화상자
apps/web/src/shared/lib/query/shared-queries.ts              # 프로젝트 고르기 키를 sharedKeys로
apps/web/src/app/(shell)/projects/[id]/page.tsx              # 머리 동작에 단추 추가
apps/web/src/messages/ko.json                                # projects.statusChange
apps/web/e2e/projects.spec.ts                                # 종료 → 필터 → 다시 진행
docs/guides/user-guide/03-projects.md                        # 3.6 종료·다시 진행, 확인 필요 제거
```
