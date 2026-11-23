# Research: 아키텍처 결정 기록 관리

모든 결정은 001~003의 구조(Modular Monolith, 커널 공개 API, 검토 공통 모듈 ADR-0020, 공유 기술 목록)를 전제로 한다.
spec의 미결 항목은 없다. 아래는 계획 단계에서 정한 설계 결정이다.

## D1. 모듈 경계

- **Decision**: 새 Bounded Context `decisions` 모듈(`apps/api/src/modules/decisions`)을 둔다. 시스템 목록은 분류 모듈
  (`taxonomy`)에 `System`으로 더한다. 기준선 대비 검사는 `baselines` 모듈이 공개 서비스(`BaselineConformance`)로 제공한다.
- **Rationale**: 영역 1개 = 모듈 1개(헌장). 시스템은 기술 목록처럼 여러 영역(ADR·향후 리뷰)이 함께 쓰는 분류 데이터다. 유효 항목
  계산 규칙은 기준선 모듈이 소유하므로 ADR 모듈이 기준선 본문을 직접 해석하지 않는다.
- **Alternatives**: ADR 모듈 안에서 기준선 본문 해석(규칙 중복, 003 변경 시 어긋남) — 기각.

## D2. ADR 본문 구조 `adr@1`

- **Decision**: 커널 `ArtifactVersion.body`에 zod로 검증하는 `adr@1` 본문을 둔다.
  `{ context, drivers[], options[{ no, name, description, pros[], cons[] }], decision{ optionNo, rationale } | null,
  consequences{ positive[], negative[], risks[] }, technologyIds[], systemIds[], exception{ reason, conflicts[] } | null }`.
  제목은 커널 `title`, 적용 범위는 커널 부문, 주 영역은 `adr` 행(D4).
- **Rationale**: 결정 동인·결과는 짧은 문장 목록이 읽기·비교·AI 인용에 유리하다(spec 가정에서 미뤘던 형식). 목록 항목은
  각 최대 500자, 서식 없는 한 줄(마크다운 인라인 허용).
- **Alternatives**: 결과를 서식 있는 텍스트 하나로(비교·인용 단위가 흐려짐) — 기각.

## D3. 대안 번호

- **Decision**: 기준선 항목 번호(003 B2·FR-005)와 같은 방식. `adr.next_option_no`로 새 대안에만 번호를 매기고, 지운 번호는
  재사용하지 않는다. 결정은 `optionNo`로 가리킨다.
- **Rationale**: 대안 댓글(anchor `option:{no}`)·대안 인용(`ADR-0046@v2 대안 2`)·버전 비교가 번호로 안정적이다.

## D4. 주 아키텍처 영역

- **Decision**: 커널은 ADR에 영역을 두지 않으므로(ID 규칙, `requiresArea`) 주 영역은 `adr.architect_area`에 보관한다.
  편집·검토 자격은 ADR 모듈의 검토 프로필이 `canEditAreaDocument(actor, area, divisions)`로 판정한다.
- **Rationale**: 커널 ID 규칙(001 FR-017)을 바꾸지 않고 영역 판정만 영역 모듈에서 한다.
- **Alternatives**: 커널 `architectArea`를 ADR에도 허용(ID 규칙·기존 정책 테스트 변경) — 기각.

## D5. 작성 권한과 제안(Proposal)

- **Decision**: 정책 표 `writable.delivery`에 `ADR`을 더한다(001 FR-014 수행팀 칸 확장 — ADR-0021로 기록). ADR 모듈은
  작성자·담당자가 아키텍트가 아니면 "제안" 상태로 보고 검토 요청을 막는다. 아키텍트는 `POST /adrs/{code}/takeover`로
  담당자를 자기로 바꾼다(커널에 `transferOwner` 명령 추가). 제안 작성자는 버전 편집자로 남는다.
- **Rationale**: 공통개발의 "제안" 흐름과 같고, 승인 책임은 아키텍트에게 남는다(clarify Q1).
- **Alternatives**: 제안 전용 상태값을 커널에 추가 — 상태 전이 표 변경이 커서 기각. "제안"은 담당자 역할로 판정한다.

## D6. 근거 인용(원칙 버전·기준선 항목)

- **Decision**: 근거는 커널 참조(`grounds`, 대상 버전 고정)로 저장해 001 전파(재검토 필요)를 그대로 쓴다. 기준선 항목 번호는
  ADR 모듈 테이블 `adr_ground_item(version_id, reference_id, item_no)`에 둔다. 상속 항목은 `BaselineConformance.resolveItem`이
  실제 항목을 가진 기준선 버전을 돌려주고 그 버전으로 참조한다.
- **Rationale**: 커널 참조는 산출물·버전 단위다. 항목 번호는 영역 데이터이므로 모듈이 소유한다.

## D7. 대체(Supersedes)

- **Decision**: 대체할 ADR은 커널 참조 `supersedes`로 저장한다. ADR 승인 후크(`afterApproved`)에서 같은 트랜잭션으로
  ① 대상 ADR 승인본을 `deprecated`로 전이(커널 `deprecate`, 대체 산출물 지정), ② `adr.superseded_by_artifact_id` 설정,
  ③ 대상 담당자 할 일·알림 `adr_superseded`를 만든다. 커널 `artifact.deprecated` 이벤트가 참조 산출물 재검토 필요를 전파한다.
  승인 시 대상이 이미 대체·폐기면 막는다(FR-013). 순환은 `supersedes` 사슬을 따라가 검사한다.
- **Rationale**: 커널에 "대체됨" 생애 상태를 새로 두지 않고 `deprecated` + 대체 산출물로 표현한다(원칙·기준선 폐기·대체와 같은
  방식). 화면은 `superseded_by`가 있으면 "대체됨 → ADR-xxxx", 없으면 "폐기됨"으로 표시한다.
- **Alternatives**: `ArtifactLifecycle.superseded` 추가 — 커널·필터·검색 전반 변경, 기각.

## D8. 기준선 대비 검사(Conformance)

- **Decision**: `baselines` 모듈에 `BaselineConformance.check({ divisionCodes, technologyIds, today })`를 둔다. 적용 범위의 각
  부문(전사 공통 포함)에 대해 기술 기준표(003 B8)와 같은 유효 항목 규칙(부문 재정의 적용)으로 승인 기준선을 모으고, 기술별로
  "금지" 또는 기한 지난 "퇴출 예정" 항목을 `{ technologyId, citation(BSL@v #n), level, versionLabel, division }` 목록으로
  돌려준다. 노출 범위와 무관하게 판정한다(검사 결과에는 인용만 담고 내용은 권한에 따라 보임).
- **Rationale**: clarify Q4(적용 범위에 걸리는 모든 기준선 자동 검사). 기준표와 같은 함수를 써서 결과가 일치한다.
- 검사 시점: 편집기 사전 검사, 검토 요청(예외 사유·기준선 검토자 확인), 승인(새 어긋남이면 막음 FR-008).

## D9. 기준선 검토자 조건

- **Decision**: 검토 공통 모듈에 프로필 확장 지점 `reviewerRequirements(version) → { label, satisfiedBy(reviewer) }[]`를 더한다.
  ADR 프로필은 어긋난 기준선마다 "그 기준선의 영역 + 적용 범위 부문 중 하나에 아키텍트 역할" 조건을 돌려준다. 공통 모듈은
  검토 요청·검토자 변경·승인 직전에 모든 조건이 미제외 검토자로 충족되는지 확인하고, 깨지면 `reviewer-requirement` 문제로 막는다.
- **Rationale**: clarify Q2. 원칙·기준선은 조건이 없으므로 기존 동작은 바뀌지 않는다(ADR-0020 확장, ADR-0021에 함께 기록).

## D10. 대상 시스템 목록

- **Decision**: `taxonomy`에 `system` 테이블(이름·정규화 이름·별칭·소속 부문·사용 여부·병합 대상)과 `/systems` API를 기술 목록과 같은
  구조로 둔다. 등록은 ADR을 만들 수 있는 사용자(소속 부문은 자기 권한 범위), 수정·병합은 관리자. 분류 관리에 "시스템" 탭.
- **Rationale**: clarify Q3. 기술 목록 코드(정규화·병합 해석)를 재사용한다.

## D11. 조회용 행

- **Decision**: 목록 필터·"기술을 다룬 결정"·타임라인을 위해 `adr_technology(version_id, technology_id)`,
  `adr_system(version_id, system_id)`를 본문 저장 때 다시 쓴다(003 B3과 같은 방식). 대표 버전(승인본, 없으면 최신)으로 조회한다.
- **Rationale**: 본문 JSON 검색보다 단순·빠름. 1,000건 규모(SC-003)에서 인덱스로 충분.

## D12. 결정 그래프·타임라인

- **Decision**: 서버가 `GET /adrs/{code}/graph`로 노드·간선(대체 사슬 전부, 근거, 같은 기술 ADR 최대 10건, 최대 50노드)을
  계산해 돌려주고, 웹은 새 의존성 없이 SVG로 그린다(세로 3열: 근거 | 대체 사슬 | 같은 기술). 같은 데이터를 표로도 보인다.
  타임라인은 `GET /adrs/timeline?systemId|technologyId`로 승인·대체·폐기 사건을 시간순으로 돌려준다.
- **Rationale**: 헌장 V(새 의존성 지양). 노드 수가 작아 단순 계층 배치로 충분하다. 접근성은 표 보기로 보장(FR-028).
- **Alternatives**: 그래프 라이브러리(React Flow 등) — 의존성·번들 크기 대비 이점 작음, 기각.

## D13. 개정 시 결정 고정

- **Decision**: 개정 초안(v≥2, 직전 승인본 있음) 저장 시 결정 `optionNo`와 그 대안 이름이 직전 승인본과 다르면 `decision-locked`로
  거부한다. 화면은 "새 ADR로 대체" 단추를 보이고, `POST /adrs/{code}/supersede-draft`가 본문을 복사하고 `supersedes`를 지정한 새 ADR
  초안을 만든다.
- **Rationale**: clarify Q5.

## D14. 할 일·알림 종류

- **Decision**: 검토 공통 종류(`adr_review_requested`, `adr_rejected`, `adr_approved`, `adr_reviewer_needed`)와 ADR 고유 종류
  `adr_proposal_waiting`(제안 넘겨받기 대기, 넘겨받으면 모두 완료), `adr_superseded`, `adr_baseline_reviewer_needed`를 더한다.
  재검토 필요는 커널 공통 종류를 쓴다.

## D15. 일반 산출물 API와 기존 데이터

- **Decision**: 기준선과 같이 일반 산출물 API로 ADR을 만들 수 없게 막는다(003 B14). 운영 DB의 기존 ADR 산출물은 배포 전 읽기 전용으로
  확인하고, 있으면 `adr@1`로 변환하는 마이그레이션을 둔다(지금까지 일반 API로 만든 ADR은 개발용뿐일 것으로 예상).
