# ADR-0014: DB는 Supabase PostgreSQL(도쿄)로 한다

- 상태: Accepted
- 날짜: 2026-11-20

## 맥락

ADR-0008은 DB로 Neon(싱가포르)을 정했다. 실제 배포는 이미 준비된 Supabase 프로젝트(AWS 도쿄 `ap-northeast-1`)를 쓰기로 했다.
Supabase는 `public` 스키마를 Data API(`anon`·`authenticated` 역할)로 자동 노출하고, 새 테이블에도 이 역할들에게 기본 권한을 준다.

## 결정

ADR-0008의 DB·리전 결정만 대체한다. Vercel 프로젝트 2개와 `/api` 프록시 구성은 그대로다.

- DB는 Supabase PostgreSQL 17을 쓴다.
  - 마이그레이션·seed는 소유자 역할(`postgres`)로 세션 풀러(5432)를 통해 실행한다(`MIGRATION_DATABASE_URL`).
  - 앱은 전용 역할 `app_rw`로 트랜잭션 풀러(6543)를 통해 접속한다(`DATABASE_URL`). 이 역할은 감사 테이블에 읽기·추가만 가진다(R8).
- 마이그레이션 0007에서 `anon`·`authenticated`의 public 스키마 권한을 모두 회수하고, 이후 생성될 객체의 기본 권한도 회수한다. 이 앱은 Data API를 쓰지 않는다.
- Vercel 함수 리전은 DB와 같은 도쿄(`hnd1`)로 한다.
- 런타임은 데코레이터 메타데이터에 기대지 않는다. Vercel의 빌드 도구가 메타데이터를 만들지 않을 수 있기 때문이다.
  - 생성자 주입은 모두 `@Inject(토큰)`을 명시한다.
  - 요청 본문 검증은 `@ValidBody(Dto)`로 DTO 타입을 직접 넘긴다.
  - API 문서는 런타임에 만들지 않고, 커밋된 `src/openapi.json`을 그대로 제공한다.

## 결과

- Supabase 대시보드에서 Data API를 끄거나, 최소한 이 프로젝트의 공개 키가 쓰이지 않는지 확인해야 한다. 권한 회수로 막혀 있지만 이중 장치로 끈다.
- Preview 배포마다 DB를 분리하던 Neon 브랜치 기능이 없다. Preview는 Production과 같은 DB를 쓰지 않도록 별도 Supabase 프로젝트나 스키마가 필요하다(배포 정책 결정 필요).
- 서울 리전이 아니라 한국 사용자 기준 왕복 지연이 수십 ms 더해진다.

## 검토한 대안

- Neon 유지: 이미 준비된 Supabase 프로젝트가 있어 기각.
- 앱도 `postgres` 역할로 접속: 감사 이력 불변성이 트리거에만 의존하게 되어 기각.
