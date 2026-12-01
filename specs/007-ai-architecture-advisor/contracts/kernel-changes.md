# 커널·기존 모듈 변경 (007)

AI 권고와 프로젝트가 기존 모듈에 요구하는 변경이다. 권한을 넓히지 않는다. 새 ADR은 ADR-0023(AI 제공자와 에이전트 실행)·ADR-0024(객체
스토리지)이고, 프로젝트는 새 ADR 없이 여기에 기록한다(research R9·R15).

## artifacts (커널)·정책

| 변경 | 내용 | 근거 |
| --- | --- | --- |
| `artifact.project_id` | nullable FK → `project`. ADR·REV만 허용, 프로젝트 부문 ∈ 산출물 부문 | R9, FR-031 |
| 생성·메타데이터 수정 입력 `projectCode` | `POST /artifacts`(ADR·REV 생성 경로)와 메타데이터 수정에 선택 필드. 변경 감사 전후 값 | FR-031 |
| 목록 필터 `projectCode` | `{부문}/{코드}` 또는 `none`. `ListArtifactsQuery`에 조건 하나 | FR-031, 에이전트 `search_artifacts` |
| 요약·상세 응답 `project: ProjectRef?` | ADR·REV 목록·상세·인쇄에 프로젝트 칩 | FR-031 |
| `parseItemCitation` | `CODE@vN` + 선택 항목 키(`#n`·`C-n`·`F-n`·`K-n`·`B-n`·`A-n`) 파싱. 기존 `parseCitation`은 그대로 | R5 |
| 정책 관리 동작 | `project.manage`(관리자, 그 부문 아키텍트), `ai.manage`(관리자). `users/get-me` 권한 이름에 추가 | R9, R11 |
| 이력 표시 | 버전 이력에 `ai_application` 출처 "AI 제안으로 추가(AI-xxxx)" 줄 | FR-019 |

## taxonomy

| 변경 | 내용 |
| --- | --- |
| `Project`·`ProjectSystem` 모델, `ProjectService`(공개) | 등록·수정·종료·목록·상세, 이름·코드 검색 |
| 시스템 병합 처리 | `project_system`의 시스템도 병합 대상으로 옮김 |

## decisions (ADR)

| 변경 | 내용 |
| --- | --- |
| 공개 서비스 `AdrDrafts.createFromProposal(actor, input)` | 004 초안 생성과 같은 검증·권한·번호 매기기. 입력은 `AdrDraftPreview`. 근거는 `grounds` 참조로 추가 |
| 작성 화면 | 프로젝트 선택(부문에 따라 거름), "AI 점검" 패널 자리(slot) |

## gate-reviews (리뷰)

| 변경 | 내용 |
| --- | --- |
| 작성 화면 | 프로젝트 선택, "AI 점검" 패널 자리(slot) |
| 시스템 화면(005 FR-033) | 시스템이 속한 프로젝트 칩 |

## baselines

| 변경 | 내용 |
| --- | --- |
| `BaselineConformance.levels(divisionCode, technologyIds)` | 부문(전사 공통 포함)에서 기술마다 유효한 기준선 수준·근거 항목(표준·허용까지). 기술 기준표와 같은 규칙. 도구 `check_technologies`와 결과 후처리(FR-003)가 쓴다 |

## taxonomy (추가)

| 변경 | 내용 |
| --- | --- |
| `TechnologyService.matchNames(names)` | 이름·별칭 정규화 일치로 기술 찾기(병합 해석). 요구사항·AI 주장 속 기술 이름 판정 |

## gate-reviews·compliance 공개 서비스(추가)

영업 가림을 다시 구현하지 않도록 각 모듈이 요약 공개 서비스를 낸다(research R6).

| 서비스 | 내용 |
| --- | --- |
| `ReviewDigests.search/digest` | 승인 리뷰 검색, 버전 요약(체크리스트 `C-n`·지적 `F-n`). 영업은 결과(통과·조건부)만 |
| `AssessmentDigests.search/digest` | 승인 평가 검색, 버전 요약(판정 `K-n`·`B-n`). 영업은 등급·준수율만 |

## audit

| 이벤트 | 데이터(원문 없음) |
| --- | --- |
| `advisor.requested` | kind, 범위, 첨부 이름·크기·sha256, 가림 개수 |
| `advisor.completed` · `advisor.failed` | 제공자·모델·대체 여부·도구 호출 수·확인률·소요·실패 사유 |
| `advisor.applied` | 출처 기록(action, 대상 인용) |
| `advisor.settings_updated` | 전후 값(키 없음) |
| `project.created` · `project.updated` | 전후 값 |

감사 화면의 `advisor.*` 줄은 요청 상세(조사 기록)로 이어진다.

## inbox

알림 종류 `advisor.completed`·`advisor.scope_needed`(요청자에게, 앱 안 알림만). 할 일은 만들지 않는다.

## web 공통

| 변경 | 내용 |
| --- | --- |
| 사이드바 | "AI 조언" 그룹(새 권고, 내 권고), 관리에 "AI 설정"·"프로젝트" |
| 편집 화면 slot | ADR·리뷰 편집기가 `aiCheck` 렌더 prop을 받아 app 계층에서 `features/advisor` 패널을 끼운다(feature 간 import 금지 규칙) |
| 인용 칩 | `shared`의 인용 칩에 항목 키 표시(`BSL-TA-0003@v2 #7`) |
