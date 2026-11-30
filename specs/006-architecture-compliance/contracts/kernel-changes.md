# 커널·공통 모듈 변경 (006)

컴플라이언스 영역이 다음 모듈에 요구하는 변경이다. 권한을 넓히지 않는다.

- 커널(artifacts)
- 정책
- 검토 공통(reviews)
- 리뷰(gate-reviews)
- ADR(decisions)
- 할 일
- 검색

검토 공통의 변경은 ADR-0022(단계 결재)의 범위 안에서 선택 훅만 더하므로 새 ADR을 쓰지 않는다. 승인 상태 선택은 001에 이미 있는 `waived` 공통 상태를 쓰는 것이다.

## artifacts (커널)·정책

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| `ReferenceRelation.evidence` | 증빙 참조 종류(마이그레이션으로 enum 값 추가). 재검토 전파·하류 조회는 relation과 무관하게 동작 | research C7 |
| 정책 `canRead` 좁힘 | REV 규칙을 CMP에 확장. 그 부문에서 영업 역할만 가진 사용자는 거부 | C15, FR-041 |
| 일반 산출물 API CMP 생성 차단 | `POST /artifacts`의 `type = CMP` 거부 | BSL·ADR·REV와 같음 |
| 링크(양방향) 화면 문구 | 하류 목록에 `evidence`를 "증빙으로 인용"으로 표시. 리뷰·ADR 상세의 "인용한 산출물"에 CMP가 나옴 | FR-018 |
| `users/get-me` 권한 이름 | `compliance.campaign.manage`(관리자·아키텍트), `compliance.template.edit`(관리자·아키텍트), `compliance.adhoc`(아키텍트) | 화면 단추 노출 |

## reviews (검토 공통)

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| `ReviewProfile.approvedStatus?(version, code) → 'approved' \| 'waived'` | 없으면 `approved`(기존 동작). 승인 전이·감사·알림 문구가 이 값을 씀 | C10, FR-025 |
| 검토 전이 `in_review → waived` 허용 | `checkReviewedTransition` ALLOWED에 추가 | C10 |
| `ReviewProfile.excludedReviewers?(version, code) → userId[]` | 후보 계산·요청 검증에서 요청자·편집자와 함께 제외 | C10, FR-028 |
| 단계 방식 요청의 `reviewerRequirements` 검사 확인 | 단계 요청 경로에서도 요건 검사(요청·승인 직전)가 도는지 통합 테스트로 확인하고, 빠져 있으면 호출 추가 | C10, FR-024 |

원칙·기준선·ADR·리뷰 프로필은 새 훅을 정의하지 않으므로 동작이 바뀌지 않는다(002~005 회귀로 확인).

## gate-reviews (리뷰)

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| 공개 서비스 `ReviewEvidence.forSystem(systemId, viewer)` | 게이트별 최신 승인 리뷰 버전의 체크리스트 응답(근거 포함)·지적사항(현재 상태)·주요 사용 기술. 볼 수 있는 것만 | C8, FR-016 |
| `ReviewEvidence.resolve(citations)` | `REV-…@vN C-n`·`F-n` 인용의 현재 표시값(응답·지적사항 상태) | FR-017, US3-3 |
| 리뷰 상세 "이 리뷰를 인용한 평가" | 커널 하류 조회로 CMP 목록 표시(웹) | FR-018 |

## decisions (ADR)

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| 공개 서비스 `AdrExceptions.forSystem(systemId)` | 시스템 대상 승인 ADR 버전의 관련 기술·예외(사유·conflicts) | C8·C9, FR-019·FR-021 |

## baselines·principles

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| 없음(서비스) | `BaselineConformance.check`, `citableItems` 그대로 | C9 |
| 상세 화면 역조회 패널 | "이 항목을 미준수·예외 승인으로 판정한 평가 n건"(컴플라이언스 공개 API 호출, 웹) | FR-047 |

## inbox·cron·search

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| Vercel Cron `/internal/cron/compliance-deadlines` (`20 23 * * *`) | 회차 마감·시정 조치 기한·예외 만료 알림, CRON_SECRET 보호, 멱등 | C17 |
| 할 일 종류 추가 | C18 목록. 웹 `KINDS`·감사 `TONES` | C18 |
| ⌘K에 CMP | 볼 수 있는 평가를 ID·시스템 이름·회차 이름으로. 영업에게는 결재 요청 이후 평가의 ID·제목만 | FR-046, C15 |
