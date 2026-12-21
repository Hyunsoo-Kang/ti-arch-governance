/**
 * 070 검색 측정용 문서와 질문·정답. 모두 지어낸 내용이며 실제 고객·시스템과 관계없다.
 * 정답은 문서 key로 적는다. 구현을 맞추려고 질문을 바꾸지 않는다 — 못 찾는 질문도 그대로 두고 비율로 본다.
 */
export interface CatalogFixture {
  key: string
  type: 'PRN' | 'BSL' | 'ADR'
  division: 'FIN' | 'COMMON'
  title: string
  text: string
}

export interface ReviewFixture {
  key: string
  title: string
  system: string
  summary: string
  notes: string[]
  findings: { title: string; body: string }[]
}

export interface AssessmentFixture {
  key: string
  title: string
  system: string
  items: { key: string; judgment: string; self: string }[]
}

export const SYSTEMS = [
  { name: '카드정산시스템', aliases: ['정산계'] },
  { name: '여신관리시스템', aliases: ['LMS'] },
  { name: '고객포털', aliases: ['대고객 홈페이지'] },
  { name: '인터넷뱅킹', aliases: ['IB'] },
  { name: '사내결산시스템', aliases: [] },
]

export const TECHNOLOGIES = [
  { name: 'Kubernetes', aliases: ['K8s', '쿠버네티스'] },
  { name: 'PostgreSQL', aliases: ['Postgres', '포스트그레스'] },
  { name: 'Oracle Database', aliases: ['Oracle', '오라클'] },
  { name: 'Rocky Linux', aliases: ['로키 리눅스'] },
  { name: 'Apache Kafka', aliases: ['Kafka', '카프카'] },
  { name: 'Redis', aliases: ['레디스'] },
]

export const TARGETS: CatalogFixture[] = [
  {
    key: 'os',
    type: 'ADR',
    division: 'FIN',
    title: '카드 정산 배치 서버 OS로 Rocky Linux 채택',
    text: 'CentOS 지원 종료에 따라 정산 배치 서버의 운영체제를 정한다. 표준 OS를 따른다.',
  },
  {
    key: 'outbox',
    type: 'ADR',
    division: 'FIN',
    title: '카드 승인·취소 이벤트의 아웃박스 전달',
    text: '원장 저장과 이벤트 발행을 한 트랜잭션으로 묶는다. Kafka로 보내고 중복 처리는 받는 쪽이 멱등 키로 막는다.',
  },
  {
    key: 'loan-db',
    type: 'ADR',
    division: 'FIN',
    title: '여신 원장 DB를 PostgreSQL로 전환',
    text: 'Oracle 라이선스 비용과 이관 난이도를 비교했다. 저장 프로시저는 단계로 나누어 이관한다.',
  },
  {
    key: 'encrypt',
    type: 'PRN',
    division: 'COMMON',
    title: '개인정보는 암호화해 저장한다',
    text: '주민등록번호와 계좌번호는 AES-256으로 암호화하고 키는 별도 저장소에서 관리한다.',
  },
  {
    key: 'gateway',
    type: 'PRN',
    division: 'FIN',
    title: '외부 연계는 API 게이트웨이를 거친다',
    text: '제휴사 호출은 게이트웨이에서 인증과 호출량 제한을 받는다.',
  },
  {
    key: 'container',
    type: 'BSL',
    division: 'FIN',
    title: '금융 컨테이너 플랫폼 기준선',
    text: 'Kubernetes 1.30 이상 허용. Docker Swarm 금지. 노드 운영체제는 표준 이미지를 쓴다.',
  },
  {
    key: 'session',
    type: 'ADR',
    division: 'FIN',
    title: '세션 저장소로 Redis 사용',
    text: '웹 서버 확장 시 로그인 세션을 공유한다. 만료는 30분이다.',
  },
  {
    key: 'log-pii',
    type: 'PRN',
    division: 'COMMON',
    title: '로그에 개인정보를 남기지 않는다',
    text: '이름·전화번호·토큰은 가린 값으로만 기록한다.',
  },
  {
    key: 'dr',
    type: 'ADR',
    division: 'FIN',
    title: '재해복구 센터 이중화 방식',
    text: 'RTO 4시간, RPO 15분을 목표로 제2센터에 비동기 복제한다. 장애 선언 절차를 함께 둔다.',
  },
  {
    key: 'rollback',
    type: 'PRN',
    division: 'FIN',
    title: '배포는 되돌릴 수 있어야 한다',
    text: '블루그린 배포를 기본으로 하고 10분 안에 롤백한다. DB 변경은 앞뒤 버전과 호환되게 한다.',
  },
  {
    key: 'sso',
    type: 'ADR',
    division: 'FIN',
    title: '고객포털 인증을 OIDC로 통합',
    text: 'SSO 서버를 두고 세 개 사이트의 계정을 합친다. 비밀번호는 한곳에서만 받는다.',
  },
  {
    key: 'mfa',
    type: 'PRN',
    division: 'COMMON',
    title: '관리자 접속은 다중 인증을 쓴다',
    text: '운영 서버 관리자는 OTP 또는 보안 키로 한 번 더 확인한다.',
  },
  {
    key: 'log-search',
    type: 'ADR',
    division: 'FIN',
    title: '로그 수집을 OpenSearch로 통합',
    text: '서버마다 흩어진 로그를 한곳에 모으고 90일 보관한다.',
  },
]

const TOPICS = [
  '서버',
  '데이터',
  '로그',
  '배포',
  '배치',
  'DB',
  '보안',
  '이벤트',
  '카드',
  '인증',
  '연계',
  '플랫폼',
]
const CHORES = ['담당 변경', '점검 일정', '비용 배분', '교육 계획', '용어 정리']

/** 흔한 낱말 하나씩만 맞는 최근 문서. 정답보다 나중에 넣는다 */
export const NOISE: CatalogFixture[] = TOPICS.flatMap((topic, i) =>
  CHORES.map((chore, j) => ({
    key: `noise-${i}-${j}`,
    type: (['ADR', 'PRN', 'BSL'] as const)[j % 3] ?? 'ADR',
    division: 'FIN' as const,
    title: `${topic} ${chore}`,
    text: `${TOPICS[(i + 3) % TOPICS.length] ?? ''} 업무의 ${chore}을 정한다. 담당 부서와 시기를 적는다.`,
  })),
)

export const REVIEWS: ReviewFixture[] = [
  {
    key: 'rev-card',
    title: '카드정산시스템 2027 1차 착수 리뷰',
    system: '카드정산시스템',
    summary: '정산 배치 재구축의 착수 검토.',
    notes: ['표준 OS를 따른다.', '연계 목록을 제출했다.'],
    findings: [{ title: '암호화 키 교체 주기 미정', body: '키를 언제 누가 바꾸는지 정하지 않았다.' }],
  },
  {
    key: 'rev-loan',
    title: '여신관리시스템 2027 1차 설계 리뷰',
    system: '여신관리시스템',
    summary: '원장 이관 설계 검토.',
    notes: ['배치 창이 두 시간을 넘어 야간 마감과 겹친다.', '이관 순서를 확인했다.'],
    findings: [{ title: 'DB 커넥션 풀 고갈 위험', body: '동시 접속이 몰리면 대기열이 쌓인다.' }],
  },
  {
    key: 'rev-portal',
    title: '고객포털 2027 1차 오픈 리뷰',
    system: '고객포털',
    summary: '화면 개편 오픈 검토.',
    notes: ['부하 시험을 마쳤다.'],
    findings: [{ title: '이미지 대체 텍스트 누락', body: '웹 접근성 기준에 맞지 않는 화면이 있다.' }],
  },
  ...['상반기', '하반기', '추가', '보완', '최종', '정기'].map((name, i) => ({
    key: `rev-noise-${i}`,
    title: `사내결산시스템 ${name} 리뷰`,
    system: '사내결산시스템',
    summary: `${name} 배치와 데이터 점검.`,
    notes: ['서버 구성을 확인했다.'],
    findings: [{ title: '문서 갱신 필요', body: '운영 문서의 담당자가 바뀌었다.' }],
  })),
]

export const ASSESSMENTS: AssessmentFixture[] = [
  {
    key: 'cmp-ib',
    title: '인터넷뱅킹 2027 정기 평가',
    system: '인터넷뱅킹',
    items: [
      { key: 'K-1', judgment: '표준을 따른다.', self: '준수' },
      { key: 'K-2', judgment: '백업 복구 훈련 기록이 없어 미준수로 판정한다.', self: '훈련 예정' },
    ],
  },
  {
    key: 'cmp-portal',
    title: '고객포털 2027 정기 평가',
    system: '고객포털',
    items: [
      { key: 'K-1', judgment: '패치 적용이 분기 계획보다 늦다.', self: '방화벽 예외를 신청했다.' },
      { key: 'B-1', judgment: '기준선에 있는 버전을 쓴다.', self: '' },
    ],
  },
  ...['상반기', '하반기', '추가', '보완'].map((name, i) => ({
    key: `cmp-noise-${i}`,
    title: `사내결산시스템 ${name} 평가`,
    system: '사내결산시스템',
    items: [{ key: 'K-1', judgment: '서버와 데이터 관리 기준을 따른다.', self: '준수' }],
  })),
]

export interface Question {
  query: string
  /** 070 전 코드에서 정답이 나온 자리. 결과에 없었으면 null */
  before: number | null
  answer: string
}

export const QUESTIONS: Question[] = [
  { query: 'Rocky Linux 배치 서버', before: 7, answer: 'os' },
  { query: '카드 이벤트 아웃박스', before: 17, answer: 'outbox' },
  { query: '여신 DB 전환', before: 8, answer: 'loan-db' },
  { query: '주민등록번호 암호화 저장', before: 4, answer: 'encrypt' },
  { query: '외부 연계 API 게이트웨이', before: 1, answer: 'gateway' },
  { query: '컨테이너 플랫폼 기준', before: 5, answer: 'container' },
  { query: 'K8s 버전', before: null, answer: 'container' },
  { query: '쿠버네티스 대신 Swarm', before: 1, answer: 'container' },
  { query: '레디스 세션', before: 1, answer: 'session' },
  { query: '서버 운영 데이터 개인정보 로그', before: null, answer: 'log-pii' },
  { query: '재해복구 RTO', before: 1, answer: 'dr' },
  { query: '장애 센터 이중화', before: 1, answer: 'dr' },
  { query: 'DR 목표 시간', before: 1, answer: 'dr' },
  { query: '배포 롤백', before: 5, answer: 'rollback' },
  { query: '고객포털 SSO 인증', before: 8, answer: 'sso' },
  { query: '통합 로그인', before: 2, answer: 'sso' },
  { query: '관리자 접속 OTP', before: 1, answer: 'mfa' },
  { query: '서버 로그 수집 보관', before: 17, answer: 'log-search' },
  { query: '포스트그레스 이관', before: 1, answer: 'loan-db' },
  { query: '카프카 중복 처리', before: 1, answer: 'outbox' },
  { query: '암호화 키 교체 주기', before: null, answer: 'rev-card' },
  { query: '커넥션 풀 고갈', before: null, answer: 'rev-loan' },
  { query: '야간 마감 배치', before: null, answer: 'rev-loan' },
  { query: 'LMS 설계 리뷰', before: 1, answer: 'rev-loan' },
  { query: '접근성 대체 텍스트', before: null, answer: 'rev-portal' },
  { query: '백업 복구 훈련', before: null, answer: 'cmp-ib' },
  { query: '패치 적용 지연', before: null, answer: 'cmp-portal' },
]
