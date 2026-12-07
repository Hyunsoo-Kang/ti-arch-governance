import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module.js'
import { PrincipleReview } from '../src/modules/principles/application/principle-review.js'
import { PrincipleWriter } from '../src/modules/principles/application/principle-writer.js'
import type { PrincipleBodyV2 } from '../src/modules/principles/domain/principle-body.js'
import { SUBJECT_READER, type SubjectReader } from '../src/modules/users/index.js'
import type { ArchitectArea } from '../src/shared/authz/index.js'
import { Database } from '../src/shared/prisma/transaction.js'
import { ensureSeedUser } from './seed-user.js'

type Demo = { name: string; area: ArchitectArea } & Omit<PrincipleBodyV2, 'scope'>

const ADR =
  '수행팀이 대안·영향·보완 대책을 담은 ADR을 작성하고 해당 영역 아키텍트 2인이 승인한다. 승인된 ADR은 다음 정기 리뷰에서 재검토한다.'

/** 시연 원칙 12개(010 FR-009). AA는 애플리케이션, TA는 인프라, DA는 데이터 영역. 그룹 IT(TI팀)가 금융·항공·물류 시스템 리뷰에서 실제로 쓰는 수준의 내용 */
const DEMO: Demo[] = [
  {
    name: '클라우드 관리형 서비스 우선',
    area: 'TA',
    statement:
      '새 시스템의 데이터베이스·메시징·캐시·검색은 클라우드 관리형 서비스를 먼저 쓰고, 직접 설치·운영은 예외로 둔다.',
    problem:
      '시스템마다 VM에 PostgreSQL·Kafka·Redis를 직접 설치해 운영하면서 패치·백업·이중화 방식이 제각각이다. 야간 장애 때 담당자 한 명만 구성을 알아 복구가 늦어지고, 보안 패치가 수개월씩 밀린 인스턴스가 감사에서 반복 지적되었다.',
    benefits: [
      '패치·백업·장애 조치를 공급자 SLA로 넘겨 운영 인력을 업무 개발에 돌린다',
      '이중화·자동 백업이 기본값이라 RPO·RTO가 시스템마다 들쭉날쭉하지 않다',
      '보안 패치 지연으로 인한 감사 지적을 없앤다',
    ],
    dos: [
      'DB는 관리형 RDBMS(예: Aurora PostgreSQL, Cloud SQL)를 기본으로 고른다',
      '메시징은 관리형 Kafka(MSK 등)나 관리형 큐를 쓰고 브로커 설정은 그룹 표준 템플릿을 따른다',
      '관리형 서비스의 백업 보존 기간·다중 AZ 설정을 설계서에 적는다',
      '공급자 종속이 큰 기능(전용 SQL 확장 등)은 써도 되는지 설계 리뷰에서 함께 본다',
    ],
    donts: [
      '같은 기능의 관리형 서비스가 있는데 VM에 미들웨어를 직접 설치하지 않는다',
      '관리형 서비스의 자동 백업을 끄거나 단일 AZ로 운영 환경을 만들지 않는다',
    ],
    checks: [
      '직접 설치·운영하는 미들웨어가 있는가? 있다면 관리형 대안을 검토했는가?',
      '운영 DB의 다중 AZ·자동 백업·보존 기간이 설계서에 적혀 있는가?',
      '공급자 고유 기능에 의존하는 부분과 그 이전 비용이 파악되었는가?',
    ],
    exceptions: {
      conditions:
        '금융 규제로 데이터가 그룹 IDC 밖으로 나갈 수 없거나, 관리형 서비스가 필요한 버전·기능(예: 특정 확장 모듈)을 지원하지 않을 때',
      process: ADR,
    },
    impacts: {
      organization: '인프라팀의 미들웨어 설치 업무가 줄고, 클라우드 계정·서비스 한도 관리 역할이 생긴다.',
      technology: '관리형 서비스 표준 템플릿(Terraform 모듈)과 접속 방식(IAM 인증)을 정비해야 한다.',
      cost: '인스턴스 단가는 직접 운영보다 20~40% 높지만, 운영 인력·장애 비용을 포함한 총비용은 낮아진다.',
    },
  },
  {
    name: 'API 우선 설계',
    area: 'AA',
    statement:
      '시스템 간 연계는 화면이나 DB가 아니라 버전이 붙은 API 계약을 먼저 정의하고, 계약을 기준으로 개발한다.',
    problem:
      '다른 시스템의 DB 테이블을 직접 읽거나 DB 링크로 연계한 곳이 많아, 한 시스템의 컬럼 변경이 예고 없이 다른 시스템 장애로 번진다. 연계 명세가 문서로만 있어 실제 동작과 다르고, 누가 어떤 데이터를 쓰는지 아무도 모른다.',
    benefits: [
      '내부 구조를 바꿔도 계약만 지키면 소비 시스템에 영향이 없다',
      '계약 문서(OpenAPI)에서 클라이언트·목 서버를 만들어 병행 개발이 가능하다',
      'API 게이트웨이에서 호출자·호출량을 볼 수 있어 영향 분석이 쉬워진다',
    ],
    dos: [
      '연계 API는 OpenAPI 3 계약을 먼저 작성해 저장소에 두고 리뷰를 받는다',
      'URL이나 헤더에 주 버전(v1, v2)을 붙이고, 깨지는 변경은 새 주 버전으로 낸다',
      '외부·타 부문에 여는 API는 그룹 API 게이트웨이에 등록한다',
      '오류 응답은 RFC 9457(problem+json) 형식을 따른다',
    ],
    donts: [
      '다른 시스템의 DB 테이블을 직접 조회·수정하거나 DB 링크로 연계하지 않는다',
      '계약 없이 구현 코드에서 API 명세를 사후 추출해 문서로 대신하지 않는다',
      '구 버전 API를 소비자 확인 없이 폐기하지 않는다',
    ],
    checks: [
      '신규·변경 연계마다 OpenAPI 계약이 있고 버전이 붙어 있는가?',
      '다른 시스템의 DB에 직접 접근하는 연계가 남아 있는가?',
      '깨지는 변경의 경우 구 버전 병행 기간과 소비자 공지 계획이 있는가?',
    ],
    exceptions: {
      conditions:
        '대량 정산 파일 등 API로 처리하기 어려운 일괄 이관, 또는 공급사 패키지가 API를 제공하지 않는 경우',
      process: ADR,
    },
    impacts: {
      organization: 'API 소유 팀을 지정하고, 계약 변경은 소비 팀과 합의하는 절차가 필요하다.',
      technology: 'API 게이트웨이 등록, 계약 린트(Spectral) 파이프라인 단계를 추가한다.',
      cost: '설계 초기에 계약 작성 시간이 늘지만 연계 장애·재작업 비용이 줄어든다.',
    },
  },
  {
    name: '데이터 소유권과 단일 출처',
    area: 'DA',
    statement:
      '모든 핵심 데이터에는 하나의 원천 시스템과 데이터 오너가 있고, 다른 시스템은 원천에서 받아 쓴다.',
    problem:
      '고객·운항편·화물 같은 핵심 데이터가 여러 시스템에 각자 저장·수정되어 값이 서로 다르다. 어느 값이 맞는지 판단할 기준이 없어 보고서마다 숫자가 다르고, 개인정보 파기 요청 때 사본 위치를 다 찾지 못한다.',
    benefits: [
      '보고서·화면의 숫자가 원천 기준으로 일치한다',
      '개인정보 파기·정정 요청 시 사본 위치를 추적할 수 있다',
      '데이터 품질 문제의 책임자가 분명해진다',
    ],
    dos: [
      '핵심 데이터 엔터티마다 원천 시스템과 데이터 오너를 데이터 카탈로그에 등록한다',
      '사본이 필요하면 CDC·이벤트로 원천 변경을 받아 갱신하고, 사본은 읽기 전용으로 둔다',
      '사본을 둘 때는 보존 기간과 파기 방법을 함께 정한다',
    ],
    donts: [
      '원천이 아닌 시스템에서 핵심 데이터를 수정해 원천과 다르게 만들지 않는다',
      '야간 배치로 다른 시스템의 테이블을 통째로 복제해 두고 출처를 남기지 않는다',
    ],
    checks: [
      '이 시스템이 원천인 데이터와 사본인 데이터가 구분되어 있는가?',
      '사본 데이터는 어떤 경로(CDC·이벤트·API)로 갱신되고 지연은 얼마인가?',
      '사본의 보존 기간·파기 방법이 정해져 있는가?',
    ],
    exceptions: {
      conditions:
        '오프라인 운항 단말·물류 현장 단말처럼 연결이 끊기는 환경에서 로컬 사본을 수정해야 하는 경우(재연결 시 원천과 동기화)',
      process: ADR,
    },
    impacts: {
      organization: '부문별 데이터 오너를 지정하고 데이터 거버넌스 협의체에서 분쟁을 조정한다.',
      technology: '데이터 카탈로그 등록과 CDC 파이프라인이 필요하다.',
      cost: '중복 저장·정합성 보정 작업 비용이 줄어든다.',
    },
  },
  {
    name: '보안 기본값: 최소 권한과 암호화',
    area: 'TA',
    statement: '모든 시스템은 최소 권한으로 접근을 허용하고, 저장·전송 데이터를 기본으로 암호화한다.',
    problem:
      '운영 DB 계정을 여러 애플리케이션이 공유하고 관리자 권한을 상시 부여한 곳이 있다. 내부망이라는 이유로 평문 통신을 쓰는 연계가 남아 있어, 금융 감독 점검에서 반복 지적되고 사고 시 피해 범위를 가늠하기 어렵다.',
    benefits: [
      '계정이 탈취돼도 피해 범위가 그 역할 권한으로 제한된다',
      '전자금융감독규정·개인정보보호법의 암호화 요건을 기본으로 충족한다',
      '접근 기록으로 사고 원인을 추적할 수 있다',
    ],
    dos: [
      '애플리케이션마다 별도 서비스 계정을 쓰고 필요한 테이블·작업 권한만 준다',
      '비밀번호·키는 시크릿 관리 서비스(Vault, Secrets Manager)에 두고 주기적으로 교체한다',
      '저장 데이터는 KMS 키로 암호화하고 내부 통신도 TLS 1.2 이상을 쓴다',
      '운영 관리자 권한은 승인된 시간에만 부여(JIT)하고 사용 기록을 남긴다',
    ],
    donts: [
      '여러 시스템이 같은 DB 계정을 공유하지 않는다',
      '소스 코드·설정 파일·CI 변수에 평문 비밀번호를 두지 않는다',
      '내부망이라는 이유로 평문 프로토콜(HTTP, FTP, Telnet)을 쓰지 않는다',
    ],
    checks: [
      '서비스 계정별 권한 목록이 있고, 쓰지 않는 권한이 없는가?',
      '비밀값이 저장소·설정 파일에 평문으로 남아 있지 않은가?',
      '저장·전송 구간이 모두 암호화되어 있는가? 예외 구간은 무엇인가?',
      '운영 관리자 권한은 어떻게 부여·회수되고 기록되는가?',
    ],
    exceptions: {
      conditions:
        '암호화를 지원하지 않는 레거시 장비·공급사 패키지와의 연계로, 대체 통제(전용망 분리·접근 제어)가 있는 경우',
      process: `정보보호팀 검토를 거친 뒤 ${ADR}`,
    },
    impacts: {
      organization: '정보보호팀과 권한 검토 주기(분기)를 맞추고 계정 오너를 지정한다.',
      technology: '시크릿 관리·KMS·인증서 자동 갱신 체계가 필요하다.',
      cost: 'KMS·시크릿 관리 서비스 사용료가 늘지만 감독 지적·사고 대응 비용을 줄인다.',
    },
  },
  {
    name: '관측 가능성: 로그·지표·추적',
    area: 'TA',
    statement:
      '운영 시스템은 구조화된 로그, 핵심 지표, 분산 추적을 기본으로 내보내 그룹 관측 플랫폼에서 볼 수 있어야 한다.',
    problem:
      '장애가 나면 서버에 접속해 텍스트 로그를 grep하는 것이 유일한 방법인 시스템이 많다. 여러 시스템을 거치는 예약·결제 거래는 어디서 느려졌는지 알 수 없어, 원인 파악에만 수 시간이 걸리고 고객 문의가 먼저 들어온다.',
    benefits: [
      '고객보다 먼저 이상을 알아채고 평균 복구 시간(MTTR)을 줄인다',
      '시스템 경계를 넘는 거래를 추적 ID 하나로 따라갈 수 있다',
      '용량·성능 추세를 보고 증설 시점을 미리 정한다',
    ],
    dos: [
      '로그는 JSON 구조로 남기고 추적 ID·거래 ID를 모든 로그에 넣는다',
      'OpenTelemetry로 추적·지표를 내보내고 그룹 관측 플랫폼에 연결한다',
      '서비스마다 요청량·오류율·지연(RED) 지표와 SLO를 정하고 경보를 건다',
    ],
    donts: [
      '로그에 주민번호·카드번호·비밀번호 같은 민감정보를 남기지 않는다',
      '경보 기준 없이 대시보드만 만들어 두지 않는다',
    ],
    checks: [
      '외부 진입점부터 DB까지 하나의 추적 ID로 따라갈 수 있는가?',
      '핵심 서비스의 SLO와 경보 기준·수신자가 정해져 있는가?',
      '로그에 민감정보가 마스킹되어 있는가?',
    ],
    exceptions: {
      conditions: '공급사 패키지라 계측 코드를 넣을 수 없는 경우(이때도 로그 수집·외형 지표는 연결한다)',
      process: ADR,
    },
    impacts: {
      organization: '서비스 팀이 SLO와 경보 당번을 직접 맡는다.',
      technology: 'OpenTelemetry SDK·수집기 배포와 로그 형식 표준화가 필요하다.',
      cost: '로그·지표 저장량이 늘어 보존 기간·샘플링 정책으로 비용을 관리해야 한다.',
    },
  },
  {
    name: '표준 기술 스택 준수',
    area: 'TA',
    statement: '새 시스템은 기술 기준선의 표준·허용 기술로 만들고, 기준선 밖 기술은 승인을 받아 쓴다.',
    problem:
      '프로젝트마다 언어·프레임워크·DB를 자유롭게 고르면서 그룹 안에 같은 용도의 기술이 대여섯 개씩 운영된다. 담당자가 떠나면 유지보수할 사람이 없고, 보안 취약점이 나와도 영향받는 시스템을 빨리 찾지 못한다.',
    benefits: [
      '운영·보안 패치 대상 기술 수가 줄어 대응이 빨라진다',
      '부문 간 인력 이동과 코드 재사용이 쉬워진다',
      '취약점 공지 시 영향 시스템을 기준선에서 바로 찾는다',
    ],
    dos: [
      '설계 단계에서 해당 영역 기술 기준선의 표준·허용 기술을 먼저 고른다',
      '시스템이 쓰는 기술과 버전을 시스템 목록에 등록하고 최신으로 유지한다',
      '퇴출 예정 기술은 종료일 전에 대체 기술로 옮기는 계획을 세운다',
    ],
    donts: [
      '기준선에 없는 기술을 승인 없이 운영 환경에 들이지 않는다',
      '공급사 지원이 끝난(EOL) 버전으로 새 시스템을 만들지 않는다',
    ],
    checks: [
      '이 시스템의 기술 목록이 현재 기준선의 표준·허용 기술 안에 있는가?',
      '퇴출 예정이거나 EOL이 1년 안에 오는 기술이 있는가? 대체 계획은?',
      '기준선 밖 기술이 있다면 승인된 ADR이 있는가?',
    ],
    exceptions: {
      conditions:
        '기준선 기술로 요구사항을 충족할 수 없음이 검증되었거나, 시범(PoC) 성격으로 사용 기간이 정해진 경우',
      process: `${ADR} 시범 사용은 종료일을 ADR에 적는다.`,
    },
    impacts: {
      organization: '기준선 관리 담당 아키텍트가 분기마다 기준선을 갱신한다.',
      technology: '시스템 목록의 기술 정보 정확도가 전제다.',
      cost: '라이선스 통합 구매로 단가를 낮추고 중복 운영 비용을 줄인다.',
    },
  },
  {
    name: '장애 격리와 복원력',
    area: 'AA',
    statement:
      '한 구성 요소의 장애가 전체 서비스 중단으로 번지지 않도록 타임아웃·재시도·격벽을 설계에 넣는다.',
    problem:
      '부가 기능(마일리지 조회 등)의 응답 지연이 예약 화면 전체를 멈추게 한 장애가 반복되었다. 외부 호출에 타임아웃이 없거나 무한 재시도를 해 스레드 풀이 고갈되고, 한 시스템의 장애가 연쇄적으로 퍼진다.',
    benefits: [
      '부가 기능 장애에도 핵심 거래(예약·결제·출고)는 계속된다',
      '연쇄 장애를 막아 장애 범위와 복구 시간을 줄인다',
      '장애 상황을 미리 시험해 대응 절차를 검증한다',
    ],
    dos: [
      '모든 외부 호출에 타임아웃을 두고, 재시도는 지수 백오프와 최대 횟수를 정한다',
      '의존 서비스별로 서킷 브레이커와 스레드·커넥션 풀 격벽을 둔다',
      '부가 기능이 실패하면 기본값·캐시로 응답하는 대체 동작을 정한다',
      '핵심 서비스는 가용 영역 2곳 이상에 배포하고 장애 주입 시험을 연 1회 이상 한다',
    ],
    donts: [
      '타임아웃 없는 동기 호출을 연쇄로 묶지 않는다',
      '멱등성이 보장되지 않는 요청(결제 등)을 무조건 재시도하지 않는다',
    ],
    checks: [
      '외부 호출마다 타임아웃·재시도 정책이 정해져 있는가?',
      '의존 서비스가 죽으면 이 서비스는 어떻게 응답하는가?',
      '목표 RTO·RPO와 이를 검증한 시험 결과가 있는가?',
    ],
    exceptions: {
      conditions: '사내 업무용 저중요도 시스템으로 서비스 등급이 C 이하인 경우(다중 AZ 등 일부 요건 완화)',
      process: ADR,
    },
    impacts: {
      organization: '서비스 등급별 RTO·RPO 목표를 업무 부서와 합의한다.',
      technology: '복원력 라이브러리(Resilience4j 등)와 장애 주입 도구가 필요하다.',
      cost: '다중 AZ 배포로 인프라 비용이 늘지만 장애 손실을 줄인다.',
    },
  },
  {
    name: '개인정보 최소 수집',
    area: 'DA',
    statement: '업무 목적에 꼭 필요한 개인정보만 수집·보관하고, 목적이 끝나면 정해진 기간 안에 파기한다.',
    problem:
      '"나중에 쓸지 모른다"는 이유로 여권번호·생년월일 전체를 수집해 보관하는 시스템이 있고, 탈퇴 고객 정보가 분석용 사본에 수년째 남아 있었다. 유출 시 피해와 과징금이 보관량에 비례해 커진다.',
    benefits: [
      '유출 사고 시 피해 범위와 법적 책임을 줄인다',
      '개인정보보호법·GDPR 점검 대응이 쉬워진다',
      '저장·암호화 대상이 줄어 운영 부담이 준다',
    ],
    dos: [
      '수집 항목마다 업무 목적과 보관 기간을 설계서의 개인정보 목록에 적는다',
      '분석·시험 환경에는 가명·익명 처리한 데이터만 넘긴다',
      '보관 기간이 지난 데이터는 자동 파기 작업으로 지우고 결과를 기록한다',
    ],
    donts: [
      '목적이 정해지지 않은 개인정보 항목을 "향후 활용"을 이유로 수집하지 않는다',
      '운영 개인정보를 개발·시험 DB로 그대로 복사하지 않는다',
    ],
    checks: [
      '수집하는 개인정보 항목마다 목적과 보관 기간이 정해져 있는가?',
      '시험·분석 환경에 실제 개인정보가 들어가 있지 않은가?',
      '파기 작업이 사본(백업·분석 데이터)까지 포함하는가?',
    ],
    exceptions: {
      conditions: '법령(전자금융거래법, 항공보안법 등)이 더 긴 보관을 요구하는 경우',
      process: '개인정보보호 담당자 검토 후 근거 법령을 적어 ADR로 승인한다.',
    },
    impacts: {
      organization: '개인정보보호 담당자가 설계 리뷰에 참여한다.',
      technology: '가명 처리 도구와 자동 파기 작업이 필요하다.',
      cost: '저장·암호화 비용과 유출 시 과징금 위험을 줄인다.',
    },
  },
  {
    name: '비용 가시성(FinOps)',
    area: 'TA',
    statement:
      '클라우드 자원은 소유 팀·시스템·환경 태그를 달아 비용을 시스템 단위로 보고, 예산을 넘기 전에 알린다.',
    problem:
      '클라우드 청구서가 계정 단위로만 나와 어느 시스템이 비용을 쓰는지 모른다. 시험이 끝난 환경과 과하게 잡은 인스턴스가 몇 달씩 방치되어, 월말 정산 때에야 예산 초과를 알게 된다.',
    benefits: [
      '시스템·팀별 비용을 알아 책임 있게 줄일 수 있다',
      '방치 자원과 과다 사양을 빨리 찾는다',
      '예산 초과를 월말이 아니라 미리 안다',
    ],
    dos: [
      '모든 자원에 owner·system·env·cost-center 태그를 단다(IaC 모듈에서 강제)',
      '시스템별 월 예산과 80%·100% 경보를 설정한다',
      '개발·시험 환경은 업무 시간 외 자동 중지 일정을 건다',
      '분기마다 사용률이 낮은 자원을 검토해 사양을 줄이거나 약정 할인을 적용한다',
    ],
    donts: [
      '태그 없는 자원을 운영 계정에 만들지 않는다',
      '용량 산정 근거 없이 최대 사양으로 자원을 잡지 않는다',
    ],
    checks: [
      '모든 자원에 필수 태그가 붙어 있는가?',
      '이 시스템의 월 예상 비용과 예산 경보가 설정되어 있는가?',
      '비운영 환경의 자동 중지·삭제 계획이 있는가?',
    ],
    exceptions: {
      conditions: '태그를 지원하지 않는 공급사 서비스(이때는 계정·프로젝트를 분리해 비용을 구분)',
      process: ADR,
    },
    impacts: {
      organization: '시스템 오너가 월 비용 보고를 받고 검토한다.',
      technology: '태그 정책(SCP·Policy)과 비용 대시보드가 필요하다.',
      cost: '방치 자원 정리와 약정 할인으로 클라우드 비용을 15~30% 줄이는 것을 목표로 한다.',
    },
  },
  {
    name: '재사용 우선: 공통 플랫폼',
    area: 'AA',
    statement: '인증·알림·결제·파일 같은 공통 기능은 그룹 공통 플랫폼을 먼저 쓰고, 새로 만들지 않는다.',
    problem:
      '부문마다 로그인·SMS 발송·파일 업로드를 따로 만들어 같은 기능이 열 개 넘게 운영된다. 보안 요건이 바뀔 때마다 모든 곳을 고쳐야 하고, 품질도 제각각이라 고객 경험이 일관되지 않다.',
    benefits: [
      '공통 기능 개발 기간을 줄여 업무 기능에 집중한다',
      '보안·규제 변경을 한 곳에서 반영한다',
      '고객이 부문을 넘나들어도 같은 로그인·알림 경험을 얻는다',
    ],
    dos: [
      '설계 초기에 공통 플랫폼 목록(SSO, 알림, 결제, 파일, 코드 관리)을 확인한다',
      '공통 플랫폼에 필요한 기능이 없으면 플랫폼 팀에 요청해 함께 확장한다',
      '공통 플랫폼 연동은 플랫폼 팀이 제공하는 SDK·API 계약을 쓴다',
    ],
    donts: [
      '공통 플랫폼이 제공하는 기능을 시스템 안에 따로 구현하지 않는다',
      '공통 플랫폼의 내부 DB나 비공개 API에 직접 붙지 않는다',
    ],
    checks: [
      '이 시스템이 직접 만든 기능 중 공통 플랫폼에 있는 것이 있는가?',
      '공통 플랫폼에 없어 새로 만드는 기능은 플랫폼 팀과 협의했는가?',
      '공통 플랫폼 장애 시 이 시스템의 대체 동작은 무엇인가?',
    ],
    exceptions: {
      conditions:
        '공통 플랫폼이 요구 성능·가용성을 충족하지 못하고 플랫폼 개선 일정이 프로젝트 일정과 맞지 않는 경우',
      process: `${ADR} 플랫폼 개선 후 이전 계획을 함께 적는다.`,
    },
    impacts: {
      organization: '플랫폼 팀이 요청 접수·우선순위 절차를 운영한다.',
      technology: '공통 플랫폼의 SLA와 버전 관리가 전제다.',
      cost: '중복 개발·운영 비용을 줄이고 플랫폼 비용은 사용량으로 배분한다.',
    },
  },
  {
    name: '이벤트 기반 연계',
    area: 'AA',
    statement:
      '다른 시스템에 상태 변화를 알릴 때는 동기 호출 대신 이벤트를 발행하고, 소비 시스템이 구독한다.',
    problem:
      '운항 변경 한 건을 예약·수하물·마일리지·알림 시스템에 차례로 동기 호출로 알리다 보니, 하나만 느려도 전체 처리가 멈추고 새 소비 시스템을 붙일 때마다 발행 시스템을 고쳐야 한다.',
    benefits: [
      '발행 시스템이 소비 시스템의 장애·지연에 영향받지 않는다',
      '새 소비 시스템을 발행 쪽 수정 없이 붙일 수 있다',
      '이벤트 이력으로 상태 변화를 재처리·감사할 수 있다',
    ],
    dos: [
      '이벤트는 스키마 레지스트리에 등록한 스키마(Avro 등)로 발행하고 호환성 규칙을 지킨다',
      '이벤트에 event_id·발생 시각을 넣고 소비 쪽은 event_id로 멱등 처리한다',
      'DB 변경과 이벤트 발행은 아웃박스 패턴으로 묶어 유실을 막는다',
    ],
    donts: [
      '응답이 바로 필요한 조회를 이벤트로 억지로 바꾸지 않는다',
      '이벤트에 다른 시스템이 해석할 수 없는 내부 코드값만 담지 않는다',
    ],
    checks: [
      '이 시스템이 발행·구독하는 이벤트와 스키마가 레지스트리에 등록되어 있는가?',
      '같은 이벤트가 두 번 와도 결과가 같은가(멱등)?',
      '발행 실패·소비 실패 시 재처리 경로(아웃박스, DLQ)가 있는가?',
    ],
    exceptions: {
      conditions:
        '사용자 요청에 즉시 결과가 필요한 조회·검증, 또는 두 시스템이 강한 일관성을 요구하는 단일 거래',
      process: '설계 리뷰에서 사유를 확인하고 연계 방식을 설계서에 적는다(ADR 불필요).',
    },
    impacts: {
      organization: '이벤트 스키마 소유 팀과 변경 공지 절차가 필요하다.',
      technology: 'Kafka·스키마 레지스트리·아웃박스 라이브러리를 쓴다.',
      cost: '메시징 플랫폼 운영 비용이 들지만 연계 수정 비용이 줄어든다.',
    },
  },
  {
    name: '자동화된 배포(CI/CD)',
    area: 'TA',
    statement:
      '운영 배포는 사람이 서버에서 하지 않고, 검증 단계를 통과한 산출물을 파이프라인으로만 배포한다.',
    problem:
      '운영 서버에 접속해 수동으로 파일을 바꾸는 배포가 남아 있어, 어떤 버전이 운영 중인지 확인할 수 없고 롤백에 수 시간이 걸린다. 배포 절차서를 빠뜨려 장애가 난 사례가 분기마다 나온다.',
    benefits: [
      '운영 중인 버전과 변경 이력을 언제든 확인한다',
      '배포 실수로 인한 장애가 줄고 롤백이 분 단위로 끝난다',
      '배포 기록이 변경 관리·감사 증빙이 된다',
    ],
    dos: [
      '빌드·테스트·보안 점검(SAST, 의존성 취약점)을 파이프라인 단계로 넣는다',
      '같은 산출물(컨테이너 이미지)을 개발→검증→운영으로 승격해 배포한다',
      '운영 배포는 승인 단계를 거치고 무중단(롤링·블루그린) 방식으로 한다',
      '인프라 변경도 IaC(Terraform 등)로 같은 파이프라인을 탄다',
    ],
    donts: [
      '운영 서버에 직접 접속해 파일·설정을 바꾸지 않는다',
      '환경마다 다시 빌드한 산출물을 운영에 배포하지 않는다',
    ],
    checks: [
      '운영 배포가 파이프라인으로만 가능하고 수동 경로가 막혀 있는가?',
      '파이프라인에 테스트·보안 점검 단계가 있고 실패 시 배포가 멈추는가?',
      '롤백 절차가 자동화되어 있고 최근에 시험했는가?',
    ],
    exceptions: {
      conditions:
        '공급사 패키지로 설치 도구가 정해져 있거나, 장애 긴급 조치로 수동 변경이 불가피한 경우(사후 24시간 안에 파이프라인에 반영)',
      process: `긴급 조치는 변경 관리 기록으로 대신하고, 상시 예외는 ${ADR}`,
    },
    impacts: {
      organization: '배포 승인 권한을 변경 관리 절차와 맞춘다.',
      technology: 'CI/CD 플랫폼, 이미지 저장소, IaC 상태 관리가 필요하다.',
      cost: '파이프라인 구축 초기 비용이 들지만 배포 인력·장애 비용이 줄어든다.',
    },
  },
]

/** 성능 시험용(13번째부터). 검색이 가능하게 낱말만 바꾼다 */
const WORDS = ['클라우드', '이벤트', '보안', '관측', '데이터', '연계', '컨테이너', '캐시', '배포', '복원력']
function filler(i: number): Demo {
  const word = WORDS[i % WORDS.length] ?? '원칙'
  return {
    name: `${word} 성능 원칙 ${i + 1}`,
    area: 'TA',
    statement: `${word} 영역의 시험 원칙 ${i + 1}.`,
    problem: `${word} 문제 `.repeat(40).trim(),
    benefits: [`${word} 효과`],
    dos: [`${word} 시험 항목 ${i + 1}`],
    donts: [],
    checks: [`${word} 확인 질문 ${i + 1}?`],
    exceptions: { conditions: '', process: '' },
    impacts: { organization: '', technology: `${word} 영향`, cost: '' },
  }
}

async function main(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 쓸 수 없다')
  const count = Number(process.argv[2] ?? String(DEMO.length))
  if (!Number.isInteger(count) || count < 1 || count > 2000)
    throw new Error('사용법: seed:principles <1~2000> (앞 12개는 시연 원칙)')
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] })
  try {
    const db = app.get(Database, { strict: false }).client
    const subjects = app.get<SubjectReader>(SUBJECT_READER, { strict: false })
    // 영역마다 금융 부문 아키텍트 두 명(작성·승인)
    const pairs: Record<ArchitectArea, [string, string]> = {
      TA: [
        await ensureSeedUser(db, 'kim-ta', '김TA', { role: 'architect', area: 'TA' }, 'FIN', '0001'),
        await ensureSeedUser(db, 'seo-ta', '서TA', { role: 'architect', area: 'TA' }, 'FIN', '0004'),
      ],
      AA: [
        await ensureSeedUser(db, 'han-aa', '한AA', { role: 'architect', area: 'AA' }, 'FIN', '0201'),
        await ensureSeedUser(db, 'jang-aa', '장AA', { role: 'architect', area: 'AA' }, 'FIN', '0301'),
      ],
      DA: [
        await ensureSeedUser(db, 'kang-da', '강DA', { role: 'architect', area: 'DA' }, 'FIN', '0302'),
        await ensureSeedUser(db, 'yoo-da', '유DA', { role: 'architect', area: 'DA' }, 'FIN', '0303'),
      ],
    }
    const load = async (id: string) => {
      const subject = await subjects.load(id)
      if (!subject) throw new Error('시험 사용자를 읽지 못했다')
      return subject
    }
    const writer = app.get(PrincipleWriter, { strict: false })
    const review = app.get(PrincipleReview, { strict: false })
    const started = Date.now()
    const tally: Record<ArchitectArea, number> = { AA: 0, TA: 0, DA: 0 }
    for (let i = 0; i < count; i++) {
      const { name, area, ...body } = DEMO[i] ?? filler(i)
      const [authorId, reviewerId] = pairs[area]
      const [author, reviewer] = await Promise.all([load(authorId), load(reviewerId)])
      const { code } = await writer.create(author, {
        area,
        name,
        scope: { kind: 'divisions', codes: ['FIN'] },
        ...body,
      })
      await review.request(author, code, 1, undefined, [reviewer.userId])
      await review.decide(reviewer, code, 1, { decision: 'approve' })
      tally[area] += 1
    }
    process.stdout.write(
      `승인된 원칙 ${count}개(AA ${tally.AA}·TA ${tally.TA}·DA ${tally.DA}) (${((Date.now() - started) / 1000).toFixed(1)}초)\n`,
    )
  } finally {
    await app.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
