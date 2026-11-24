# 커널·공통 모듈 변경 (005)

리뷰 영역이 커널(artifacts)·정책·검토 공통(reviews)·기준선·할 일에 요구하는 변경이다. 권한을 넓히지 않는다. 순차 결재 확장은
ADR-0022로 기록한다.

## artifacts (커널)·정책

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| 정책 `canRead` 좁힘 | `type = REV`이고 그 부문에서 영업 역할만 가진 사용자 거부(일반 산출물·버전·댓글·반출 모두) | research R8, spec FR-031 |
| 일반 산출물 API에서 REV 생성 차단 | `POST /artifacts`의 `type = REV` 거부 | BSL·ADR과 같음 |
| `users/get-me` 권한 이름 | `review.create`(수행팀·아키텍트), `review.gate.manage`(관리자), `review.template.edit`(관리자·아키텍트) | 화면 단추 노출 |

## reviews (검토 공통, ADR-0022)

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| `artifact_reviewer.stage` | 단계 방식 결재자 순서(NULL = 기존 방식) | R5 |
| `ReviewProfile.approvalStages?` | 있으면 요청이 `stages[{order,userId}]`를 받음, 단계별 후보·자격 판정 | R5 |
| `decide` 순서 강제 | 현재 단계 결재자만 결정, 승인 시 다음 단계 할 일 `stageTurn` 종류 | R5 |
| `decide` 입력 `extra`, `checkFinal?`, `afterApproved(…, extra)` | 마지막 단계의 영역 입력(결과) | R5·R6 |
| `replaceStageReviewer` | 차례 전 단계·자격 상실 결재자 교체 | spec FR-020 |
| 후보 API | 단계 방식이면 `stages[{ order, name, candidates[] }]` 응답 | |

원칙·기준선·ADR 프로필은 `approvalStages`를 정의하지 않으므로 API·응답·할 일이 바뀌지 않는다(002~004 회귀로 확인).

## baselines

변경 없음. `BaselineConformance.check`를 그대로 쓴다(R9).

## inbox·cron

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| Vercel Cron `/internal/cron/finding-deadlines` (`0 23 * * *`) | 기한 임박 알림 1회, CRON_SECRET 보호 | R11 |
| 할 일 종류 추가 | R14 목록 | R14 |

## search

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| ⌘K에 REV | 볼 수 있는 리뷰를 ID·제목·시스템 이름으로. 영업에게는 결재 요청 이후 리뷰의 ID·제목만 | spec FR-035, R8 |
