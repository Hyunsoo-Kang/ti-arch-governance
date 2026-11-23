# 커널·공통 모듈 변경 (004)

ADR 영역이 커널(artifacts)·검토 공통(reviews)·분류(taxonomy)·기준선(baselines)에 요구하는 변경이다. 모두 권한을 넓히지 않는
일반 기능이며, 수행팀 ADR 제안(정책 표 확장)만 ADR-0021로 기록한다.

## artifacts (커널)

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| `ArtifactKernel.transferOwner(actor, code, newOwnerId)` | 담당자 변경 + 감사 `artifact.owner_transferred`. 자격 판정은 호출 모듈 | research D5 |
| 정책 표 `writable.delivery`에 `ADR` | 수행팀이 자기 부문 ADR 초안(제안)을 만들 수 있음. 검토 요청 제한은 ADR 모듈 | spec FR-001, ADR-0021 |
| `users/get-me` 권한 이름 | 아키텍트 `adr.create`(작성·검토 요청), 수행팀·공통개발 `adr.propose`(제안만). 화면 단추 노출에 씀 | research D5 |
| 일반 산출물 API에서 ADR 생성 차단 | `POST /artifacts`의 `type = ADR` 거부(BSL과 같음) | research D15 |

`supersedes`·`grounds` 참조, 재검토 전파(`artifact.version_approved`·`artifact.deprecated`), `deprecate(대체 산출물)`은 이미 있다.

## reviews (검토 공통)

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| `ReviewProfile.reviewerRequirements?` | 프로필이 검토자 요건 목록을 낼 수 있음. 요청·검토자 변경·승인 직전에 확인, 미충족은 422 `reviewer-requirement` | research D9 |
| 할 일 종류 등록 | ADR 프로필이 `adr_*` 종류를 등록(원칙·기준선과 같은 방식) | research D14 |

원칙·기준선 프로필은 요건을 정의하지 않으므로 동작이 바뀌지 않는다(회귀 테스트로 확인).

## taxonomy (분류)

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| `System` 테이블·서비스·`/systems` API | 기술 목록과 같은 정규화·병합 구조 + 소속 부문 | research D10 |
| 분류 관리 "시스템" 탭 | 관리자 수정·병합 | spec FR-005 |

## baselines (기준선)

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| `BaselineConformance.check` 공개 | 적용 범위·기술 목록 → 금지·기한 지난 퇴출 예정 항목 인용 목록(기준표와 같은 유효 항목 규칙) | research D8 |
| `BaselineConformance.resolveItem` 공개 | 기준선 버전 + 항목 번호 → 실제 보유 기준선 버전·항목(상속 해석) | research D6 |
| 기준표 패널·기준선 상세 항목에 "이 기술을 다룬 결정" 링크 | 웹 변경 | spec FR-025 |
