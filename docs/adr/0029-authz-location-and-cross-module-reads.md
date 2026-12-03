# ADR-0029: 권한 판정은 `shared/authz`에 두고, 다른 모듈 테이블은 조회 전용 쿼리에서만 읽는다(ADR-0009의 권한 판정 위치 대체)

- 상태: Accepted
- 날짜: 2026-12-03

## 맥락

- ADR-0009는 `authorize(subject, action, resource)`를 `auth` 모듈 `domain`에 둔다고 정했다. 실제 코드는 `apps/api/src/shared/authz`에
  있다(`subject.ts`·`actions.ts`·`policy.ts`, 데코레이터 `@CurrentSubject`·`@Public`). 영역 모듈 거의 전부가 이것을 쓰고, `auth`
  모듈에 두면 모든 모듈이 `auth`에 의존하게 된다. `policy.ts`는 프레임워크 없는 순수 함수이며 `shared/errors`만 쓴다.
- ADR-0004는 다른 모듈의 리포지토리에 직접 접근하지 않는다고 정했고, 린트(`eslint-plugin-boundaries`)는 다른 모듈 내부 import만
  막는다. 그런데 Prisma 클라이언트는 공용(`shared/prisma`의 `Database`)이라, 조회 쿼리 일부가 다른 모듈이 쓰는 테이블을 직접 읽는다.
  - `projects/application/hub/*.query.ts`: `artifact`, `review_gate`, `adr_technology`, `ai_request`를 허브 섹션별로 읽는다.
  - `advisor`: 인용·점검·판정 대상 확인을 위해 `artifact`, `artifact_version`을 읽는다.
- 2026-12-03 기준 `advisor`·`projects`의 Prisma 쓰기는 자기 테이블에만 있다. 다른 모듈 소유 테이블에 쓰는 코드는 찾지 못했다.

## 결정

ADR-0009 중 권한 판정 함수의 위치만 대체한다. 세션, 판정 규칙, 목록 SQL 조건, 다른 부문 단건 404는 그대로다.

- 권한 판정(`Subject`, 역할·부문, `authorize`·`authorizeAdmin`·`readScope` 등)은 모듈이 아닌 공용 기반 `shared/authz`에 둔다.
  - `policy.ts`는 순수 함수로 유지하고 NestJS·Prisma를 import하지 않는다. 단위 테스트(`policy.spec.ts`)로 검증한다(헌장 IV).
  - 세션 확인은 계속 `auth`(`session.guard.ts`)가, 활성 역할 부여에서 `Subject`를 만드는 일은 `users`(`SUBJECT_READER`)가 한다.
- 모듈 간 읽기·쓰기 규칙(ADR-0004 보완):
  - 쓰기는 그 테이블을 소유한 모듈의 공개 서비스(`index.ts`)로만 한다. 다른 모듈 테이블에 Prisma로 직접 쓰지 않는다(MUST NOT).
    소유 모듈은 그 테이블에 쓰는 유일한 모듈이며 Prisma 스키마 파일 위치와 1:1은 아니다(예: `artifact_term`·`artifact_tag`는
    `taxonomy.prisma`에 있지만 `artifacts`가 쓴다).
  - 읽기는 CQRS(경량)에 따라 같은 DB의 다른 모듈 테이블을 직접 읽어도 된다. 조건:
    - `application`의 조회 코드(Query·읽기 모델)이거나, 공개 서비스로 권한을 확인한 뒤 ID를 찾는 보조 조회일 때만 한다(예: `advisor`가
      인용 `CODE@vN`의 `artifact_version.id`를 찾음).
    - 다른 모듈의 상태 전이·불변 규칙 판단은 직접 읽은 값으로 하지 않고 소유 모듈의 공개 서비스에 맡긴다.
    - 결과에 권한·부문 격리를 적용한다. 산출물이면 `artifacts`의 공개 함수(`summarizeArtifact` 등)나 `authorize`·`readScope`로 거른다.
    - 소유 모듈이 이미 같은 조회를 공개 서비스로 내보내면 그것을 쓴다.
- 검토 방법: 린트는 import만 보므로 PR 리뷰에서 다음을 확인한다.
  - 다른 모듈 테이블에 대한 `create`·`update`·`upsert`·`delete*` 호출이 없는가(쓰기 위반).
  - 다른 모듈 테이블 읽기가 위 조건(조회 코드·보조 조회, 권한 필터)을 지키는가.
  - 테이블 이름을 바꾸는 마이그레이션은 그 테이블을 읽는 다른 모듈의 조회도 함께 고쳤는가(통합 테스트가 잡는다).

## 결과

- `authorize`를 모든 모듈이 같은 방식으로 쓰고, `auth` 모듈에 대한 의존이 생기지 않는다.
- 허브·AI 근거 같은 여러 영역을 가로지르는 화면을 별도 읽기 저장소 없이 한 번의 조회로 만든다.
- 읽는 쪽이 다른 모듈의 테이블 구조에 묶인다. 테이블 변경 때 영향 범위가 모듈 밖으로 넓어지며, 이를 통합 테스트와 리뷰로 잡는다.
- 쓰기 규칙은 자동 검사가 없어 리뷰에 의존한다. 위반이 반복되면 Prisma 모델별 접근 린트 규칙을 검토한다.

## 검토한 대안

- `authorize`를 `auth` 모듈로 옮겨 ADR-0009대로 맞추기: 모든 영역 모듈이 `auth`를 import해야 하고 순환 의존 위험이 생겨 기각.
- 모든 교차 읽기를 소유 모듈의 공개 서비스로만: 허브처럼 여러 영역을 한 화면에 모으는 조회마다 공개 서비스와 DTO가 늘어 기각(헌장 V).
  화면이 아닌 명령에는 이 방식을 쓴다.
- 모듈별 DB 스키마·권한 분리: 같은 DB를 쓰는 모놀리스(ADR-0004)에서 운영 부담만 늘어 기각.
