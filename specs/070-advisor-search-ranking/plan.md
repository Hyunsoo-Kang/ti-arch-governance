# 070 구현 계획

명세: [spec.md](spec.md). `search_artifacts` 도구의 찾기·순위만 바꾼다. DB 스키마, 공개 API, 화면은 바꾸지 않는다.

## 기술 맥락

- TypeScript strict, NestJS, Prisma, PostgreSQL 17(`pg_trgm` GIN 인덱스가 이미 있다). 새 의존성 없음.
- 시험: Vitest 단위, Testcontainers 통합. 서버리스 전제(요청마다 계산, 캐시 없음).

## 설계 요지

| 정할 것 | 결정 | 이유 |
| --- | --- | --- |
| 점수 | 낱말마다 제목·코드에 맞으면 3, 다른 곳에만 맞으면 1을 더한다. `advisor/domain/search-terms.ts`의 순수 함수 | 규칙이 한곳에 있고 단위로 시험된다. 코드는 문서를 콕 집은 것이라 제목과 같게 본다 |
| 원칙·기준선·ADR 찾기 | `artifacts`에 `SearchApprovedQuery`를 둔다. 한 SQL로 문서마다 어느 낱말이 어디에 맞았는지 받는다 | 지금처럼 낱말마다 최근 n건만 받으면 오래된 좋은 문서가 점수를 받기 전에 빠진다 |
| 권한 | 목록 조회의 권한 조건과 행마다 `summarizeArtifact`를 그대로 쓴다 | 새 권한 규칙을 만들지 않는다 |
| 찾는 글 | 승인본의 제목·본문(`approved_title`·`approved_text`)만 쓰고 결과 제목도 승인본 제목으로 낸다 | 인용은 승인본인데 초안 글로 맞거나 초안 제목이 나오지 않게 |
| 리뷰·평가 내용 | `ReviewDigests`·`AssessmentDigests`에 `searchTerms`를 더한다. DB로 후보를 좁힌 뒤, 본문을 볼 수 있을 때(`access === 'full'`)만 내용을 대조한다 | 내용 권한은 그 모듈이 안다. 진행만 보는 사람은 제목·코드·시스템·회차로 안 맞으면 결과에서 통째로 빠진다 |
| 맞은 곳 | 리뷰 `C-n`·`F-n`·`summary`, 평가 `K-n`·`B-n`을 `matchedIn`으로 낸다. 글은 싣지 않는다 | 모델이 `get_artifact`로 그 항목을 읽고 인용한다 |
| 별칭 | `TechnologyService`·`SystemService`에 `namesOf(words)`를 둔다. 정규화한 이름·별칭이 같은 것만, 병합된 것은 남는 쪽으로 | 부분 일치로 넓히면 엉뚱한 기술이 섞인다 |
| 짧은 별칭 | 넓힌 이름이 영문·숫자 두 글자 이하면 쓰지 않는다. 사용자가 직접 쓴 낱말은 두 글자도 찾는다 | "JS"가 "JSON"에 맞는 식의 잡음을 막는다 |
| 같은 뜻의 낱말 | 뒤 낱말이 앞 낱말의 넓힌 이름에 들어 있으면 하나로 합친다 | "K8s Kubernetes"로 점수가 두 배가 되지 않게 |
| 빈 검색어 | 지금 경로를 그대로 쓴다 | 최근 문서를 내는 동작을 지킨다 |

### 검토한 대안

- RRF: 낱말별 결과가 관련도순이 아니라 최근순이라 순위를 합쳐도 관련도가 되지 않는다.
- `ts_rank`(전문 검색): 한국어 형태소 분석이 없어 조사가 붙은 낱말을 놓친다(001 research).
- `pgvector`: 확장·임베딩 호출이 필요하다. 이번 측정에서 남는 실패가 동의어면 다시 본다.

## 헌장 점검

| 원칙 | 결과 |
| --- | --- |
| I 추적성 | 통과. 승인본만, 버전을 고정한 인용 |
| II 접근 통제 | 통과. 서버에서 판정한다. 내용만 맞은 결과가 샌 적이 없는지 통합 시험으로 확인 |
| III 계약 우선 | 해당 없음(공개 API 변화 없음). `openapi:check`로 확인 |
| IV 시험 | 통과. 점수·낱말은 단위, 찾기·권한은 실제 PostgreSQL 통합 |
| V 단순성 | 통과. 새 저장소·추상화 없음 |
| VII AI | 통과. 부문 전송 정책과 인용 검증을 그대로 거친다 |
| 설계 원칙 6 | 통과. 모듈 사이에는 Prisma 모양이 아닌 평범한 결과만 오간다 |

Complexity Tracking: 어긋난 것 없음.

## 바뀌는 파일

- `shared/text/term-match.ts`(새로): `escapeLike`, `matchTerms`, 낱말이 맞은 자리 타입
- `artifacts/application/search-approved.query.ts`(새로), `list-artifacts.query.ts`(조건 함수 공개), 모듈·index
- `gate-reviews/application/review-digests.ts`(`searchTerms`), `review-views.ts`(`sources` 조건 타입)
- `compliance/application/assessment-digests.ts`(`searchTerms`)
- `taxonomy/application/technology.service.ts`·`system.service.ts`(`namesOf`)
- `advisor/domain/search-terms.ts`(새로), `advisor/application/tools/search-artifacts.ts`(새로, `research-tools.ts`에서 옮김), `advisor-tools.ts`
- `search/application/search.query.ts`: `escapeLike`를 공용으로
- `docs/architecture/05-cross-cutting.md` 7장

## 측정

- `test/integration/advisor-search.int.spec.ts`와 `test/fixtures/advisor/search-corpus.ts`: 지어낸 문서와 질문·정답.
- 바꾸기 전 코드로 먼저 재고 결과를 아래에 적는다. 바꾼 뒤 같은 묶음으로 다시 잰다.

### 결과

질문 27개, 정답이 상위 5개에 든 수(문서 88개, 모두 지어낸 내용).

| | 전 | 후 |
| --- | --- | --- |
| 상위 5개 | 14 (52%) | 25 (93%) |
| 결과에 아예 없음 | 8 | 1 |
| 새로 밀려난 질문 | - | 0 |

- 질문당 시간: 측정 묶음에서 0.13초 이하. 문서 3,000개를 더 넣고 흔한 낱말로 물었을 때 0.2~0.7초(개발 PC, 한 번 잰 값).
- 못 찾은 둘:
  - "서버 운영 데이터 개인정보 로그": 정답이 전사 공통 원칙이다. 범위 우선순위(FR-002)가 점수보다 먼저라, 낱말 하나만 맞은 같은 부문 문서 20개에 밀려 결과에 없다. 전사 공통 원칙이 묻히는 일은 실제로도 생길 수 있다. 007 FR-032의 우선순위를 바꾸는 결정이라 이번에는 손대지 않았다.
  - "야간 마감 배치": 본문에만 세 낱말이 맞은 문서와 제목에 한 낱말이 맞은 문서의 점수가 3점으로 같아 7번째다.
- 두 낱말 이상으로 된 별칭("로키 리눅스")은 검색어를 띄어쓰기로 나누기 때문에 넓혀지지 않는다.
