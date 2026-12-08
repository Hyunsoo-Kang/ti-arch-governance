import type { PrismaClient } from '../src/generated/prisma/client.js'

/** 아키텍트 영역(한 단계) */
export const TAXONOMY_TERMS = [
  { scheme: 'architect_area', code: 'aa', label: '애플리케이션(AA)', sortOrder: 0 },
  { scheme: 'architect_area', code: 'ta', label: '기술(TA)', sortOrder: 1 },
  { scheme: 'architect_area', code: 'da', label: '데이터(DA)', sortOrder: 2 },
] as const

type Field =
  | { key: string; label: string; type: 'text' | 'boolean' | 'date' }
  | { key: string; label: string; type: 'number'; unit?: string; bound?: 'min' | 'max' }
  | { key: string; label: string; type: 'select'; options: readonly string[] }

interface Sub {
  code: string
  label: string
  spec: readonly Field[]
}

interface Top {
  code: string
  label: string
  children: readonly Sub[]
}

const yes = (key: string, label: string): Field => ({ key, label, type: 'boolean' })
const text = (key: string, label: string): Field => ({ key, label, type: 'text' })
const min = (key: string, label: string, unit?: string): Field => ({
  key,
  label,
  type: 'number',
  bound: 'min',
  ...(unit ? { unit } : {}),
})
const max = (key: string, label: string, unit?: string): Field => ({
  key,
  label,
  type: 'number',
  bound: 'max',
  ...(unit ? { unit } : {}),
})
const pick = (key: string, label: string, options: readonly string[]): Field => ({
  key,
  label,
  type: 'select',
  options,
})

/**
 * 기술 카테고리 2단계와 소분류 스펙 틀(US7, specs/003 taxonomy-draft.md).
 * 대분류 code 중 cloud·container·integration·security·observability·frontend·ai는 예전 한 단계 카테고리를 그대로 이어 쓴다.
 */
export const TECH_CATEGORIES: readonly Top[] = [
  {
    code: 'infra',
    label: '인프라',
    children: [
      {
        code: 'infra-server-os',
        label: '서버·OS',
        spec: [
          pick('arch', 'OS 아키텍처', ['x86_64', 'arm64']),
          { key: 'eol', label: '지원 종료일', type: 'date' },
          text('patch', '패치 정책'),
        ],
      },
      {
        code: 'infra-hardware',
        label: '물리 서버',
        spec: [
          min('cpu_cores', 'CPU 코어'),
          min('memory_gb', '메모리', 'GB'),
          yes('redundant', '전원·디스크 이중화'),
        ],
      },
      {
        code: 'infra-virtualization',
        label: '가상화',
        spec: [text('hypervisor', '하이퍼바이저 버전'), yes('ha', 'HA 구성')],
      },
      {
        code: 'infra-storage',
        label: '스토리지',
        spec: [
          pick('kind', '유형', ['블록', '파일', '오브젝트']),
          yes('encrypted', '암호화'),
          min('iops', 'IOPS'),
        ],
      },
      {
        code: 'infra-network',
        label: '네트워크',
        spec: [min('bandwidth', '대역폭', 'Gbps'), yes('redundant', '이중화')],
      },
    ],
  },
  {
    code: 'cloud',
    label: '클라우드',
    children: [
      {
        code: 'cloud-platform',
        label: '클라우드 플랫폼',
        spec: [
          pick('model', '사용 형태', ['퍼블릭', '프라이빗', '하이브리드']),
          text('regions', '허용 리전'),
          text('accounts', '계정 구조'),
        ],
      },
      {
        code: 'cloud-compute',
        label: '컴퓨팅',
        spec: [
          text('family', '인스턴스 계열'),
          min('vcpu', 'vCPU'),
          min('memory_gb', '메모리', 'GB'),
          pick('purchase', '구매 방식', ['온디맨드', '예약', '스팟']),
        ],
      },
      {
        code: 'cloud-managed-db',
        label: '관리형 데이터베이스',
        spec: [text('engine', '엔진'), yes('multi_az', '다중 AZ'), min('backup_days', '백업 보존', '일')],
      },
      {
        code: 'cloud-serverless',
        label: '서버리스',
        spec: [text('runtime', '런타임'), max('timeout', '최대 실행 시간', '초')],
      },
      {
        code: 'cloud-iac',
        label: 'IaC',
        spec: [text('state', '상태 저장소'), text('registry', '모듈 레지스트리')],
      },
      // 051 제공자별 서비스를 기능으로 나눈다(관리형 Kubernetes는 컨테이너 › 오케스트레이션)
      {
        code: 'cloud-paas',
        label: '애플리케이션 플랫폼(PaaS)',
        spec: [text('runtime', '런타임'), yes('autoscale', '자동 확장'), min('instances', '최소 인스턴스')],
      },
      {
        code: 'cloud-storage',
        label: '스토리지',
        spec: [
          pick('kind', '유형', ['객체', '블록', '파일']),
          yes('encrypted', '저장 암호화'),
          yes('versioning', '버전 관리'),
        ],
      },
      {
        code: 'cloud-network',
        label: '네트워크·CDN',
        spec: [yes('private_link', '사설 연결'), yes('waf', 'WAF 연동'), text('dns', 'DNS 영역')],
      },
      {
        code: 'cloud-messaging',
        label: '메시징·이벤트',
        spec: [yes('ordered', '순서 보장'), min('retention_days', '보존 기간', '일')],
      },
      {
        code: 'cloud-ops',
        label: '모니터링·운영',
        spec: [min('log_retention_days', '로그 보존', '일'), yes('audit', '감사 로그')],
      },
      {
        code: 'cloud-ai',
        label: 'AI 서비스',
        spec: [
          text('models', '허용 모델'),
          yes('private_endpoint', '사설 엔드포인트'),
          yes('no_training', '학습 미사용'),
        ],
      },
      {
        code: 'cloud-security',
        label: '보안·키 관리',
        spec: [yes('cmk', '고객 관리 키'), yes('mfa', 'MFA 필수')],
      },
    ],
  },
  {
    code: 'container',
    label: '컨테이너',
    children: [
      {
        code: 'container-orchestration',
        label: '오케스트레이션',
        spec: [
          pick('mode', '운영 형태', ['관리형', '자체 구축']),
          text('node_os', '노드 OS'),
          min('nodes', '최소 노드 수'),
        ],
      },
      {
        code: 'container-runtime',
        label: '런타임·이미지',
        spec: [
          text('base_image', '베이스 이미지'),
          yes('signed', '이미지 서명'),
          yes('scanned', '취약점 스캔'),
        ],
      },
      {
        code: 'container-delivery',
        label: '배포·서비스 메시',
        spec: [pick('delivery', '배포 방식', ['GitOps', '파이프라인'])],
      },
    ],
  },
  {
    code: 'backend',
    label: '백엔드',
    children: [
      {
        code: 'backend-language',
        label: '언어',
        spec: [text('distribution', '배포판'), yes('lts_only', 'LTS만 허용')],
      },
      {
        code: 'backend-framework',
        label: '프레임워크',
        spec: [text('runtime_version', '기반 언어 버전'), text('modules', '필수 모듈')],
      },
      {
        code: 'backend-was',
        label: 'WAS·런타임',
        spec: [min('heap_gb', '힙 메모리', 'GB'), yes('clustered', '클러스터링')],
      },
      {
        code: 'backend-web',
        label: '웹 서버',
        spec: [yes('tls_termination', 'TLS 종단'), yes('clustered', '이중화')],
      },
      { code: 'backend-batch', label: '배치·스케줄링', spec: [yes('restartable', '재시작 지원')] },
    ],
  },
  {
    code: 'frontend',
    label: '프론트엔드',
    children: [
      { code: 'frontend-language', label: '언어', spec: [yes('strict', '엄격 모드')] },
      {
        code: 'frontend-framework',
        label: '웹 프레임워크',
        spec: [pick('rendering', '렌더링 방식', ['CSR', 'SSR', 'SSG', '혼합'])],
      },
      { code: 'frontend-ui', label: 'UI 라이브러리·디자인 시스템', spec: [text('a11y', '접근성 기준')] },
      { code: 'frontend-state', label: '상태 관리·데이터', spec: [] },
      {
        code: 'frontend-mobile',
        label: '모바일',
        spec: [text('min_os', '최소 OS 버전'), pick('delivery', '배포 방식', ['네이티브', '하이브리드'])],
      },
    ],
  },
  {
    code: 'data',
    label: '데이터',
    children: [
      {
        code: 'data-rdbms',
        label: '관계형 DB',
        spec: [
          pick('replication', '이중화', ['없음', 'Active-Standby', 'Active-Active']),
          text('charset', '문자셋'),
          text('backup', '백업 주기'),
        ],
      },
      {
        code: 'data-nosql',
        label: 'NoSQL·캐시',
        spec: [yes('persistent', '영속성'), yes('cluster', '클러스터 모드')],
      },
      { code: 'data-search', label: '검색', spec: [min('replicas', '샤드 복제 수')] },
      { code: 'data-analytics', label: '분석·데이터 플랫폼', spec: [text('format', '저장 형식')] },
    ],
  },
  {
    code: 'integration',
    label: '메시징·연계',
    children: [
      {
        code: 'integration-broker',
        label: '메시지 브로커',
        spec: [
          min('replication', '복제 계수'),
          min('retention_days', '보존 기간', '일'),
          pick('delivery', '전달 보장', ['최대 1회', '최소 1회', '정확히 1회']),
        ],
      },
      { code: 'integration-api', label: 'API 방식', spec: [text('docs', '문서화 형식')] },
      {
        code: 'integration-gateway',
        label: 'API 게이트웨이',
        spec: [text('auth', '인증 방식'), yes('rate_limit', '호출 제한')],
      },
      { code: 'integration-eai', label: 'EAI·파일 연계', spec: [yes('encrypted', '전송 암호화')] },
    ],
  },
  {
    code: 'security',
    label: '보안',
    children: [
      {
        code: 'security-iam',
        label: '인증·인가',
        spec: [text('protocol', '프로토콜'), yes('mfa', 'MFA 필수')],
      },
      {
        code: 'security-crypto',
        label: '암호화',
        spec: [text('algorithm', '알고리즘'), min('key_bits', '키 길이', 'bit')],
      },
      { code: 'security-secrets', label: '비밀·키 관리', spec: [max('rotation_days', '교체 주기', '일')] },
      { code: 'security-scan', label: '보안 점검', spec: [text('cadence', '점검 주기')] },
    ],
  },
  {
    code: 'observability',
    label: '관측·운영',
    children: [
      {
        code: 'observability-metrics',
        label: '메트릭·모니터링',
        spec: [min('retention_days', '보존 기간', '일')],
      },
      {
        code: 'observability-logging',
        label: '로그',
        spec: [min('retention_days', '보존 기간', '일'), yes('masking', '개인정보 마스킹')],
      },
      { code: 'observability-tracing', label: '분산 추적', spec: [min('sampling', '샘플링 비율', '%')] },
    ],
  },
  {
    code: 'devops',
    label: 'DevOps',
    children: [
      { code: 'devops-scm', label: '형상 관리', spec: [yes('protected', '브랜치 보호')] },
      { code: 'devops-cicd', label: 'CI/CD', spec: [yes('approval', '승인 단계')] },
      { code: 'devops-artifact', label: '아티팩트 저장소', spec: [] },
    ],
  },
  {
    code: 'ai',
    label: 'AI',
    children: [
      { code: 'ai-ml', label: 'ML 프레임워크', spec: [] },
      {
        code: 'ai-llm',
        label: 'LLM·모델 서빙',
        spec: [pick('hosting', '호스팅', ['사내', '외부 API']), yes('egress', '데이터 반출 허용')],
      },
      { code: 'ai-vector', label: '벡터 DB', spec: [] },
    ],
  },
]

/** 예전 한 단계 카테고리 → 그 아래 기본 소분류(재분류용) */
export const LEGACY_DEFAULTS: Record<string, string> = {
  cloud: 'cloud-platform',
  container: 'container-orchestration',
  database: 'data-rdbms',
  messaging: 'integration-broker',
  integration: 'integration-api',
  security: 'security-iam',
  observability: 'observability-metrics',
  frontend: 'frontend-framework',
  ai: 'ai-ml',
}
/** 새 구조에 대분류로 이어지지 않는 예전 카테고리(사용 중지) */
const RETIRED = ['database', 'messaging']

const template = (fields: readonly Field[]) =>
  fields.map((f) => ({
    key: f.key,
    label: f.label,
    type: f.type,
    unit: f.type === 'number' ? (f.unit ?? null) : null,
    bound: f.type === 'number' ? (f.bound ?? null) : null,
    options: f.type === 'select' ? [...f.options] : [],
  }))

/**
 * 기술 카테고리 2단계를 멱등으로 맞춘다. 관리자가 고친 이름·틀은 덮어쓰지 않는다(처음 만들 때만 씀).
 * 예전 한 단계 카테고리를 이어 쓰는 대분류는 처음 이어질 때(자식이 없을 때) 이름·순서를 새 값으로 바꾼다.
 */
export async function seedTechCategories(prisma: PrismaClient): Promise<Map<string, string>> {
  for (const [topOrder, top] of TECH_CATEGORIES.entries()) {
    const existing = await prisma.taxonomyTerm.findUnique({
      where: { scheme_code: { scheme: 'tech_category', code: top.code } },
      select: { id: true, _count: { select: { children: true } } },
    })
    const parent = existing
      ? existing._count.children === 0
        ? await prisma.taxonomyTerm.update({
            where: { id: existing.id },
            data: { label: top.label, sortOrder: topOrder, parentId: null, active: true },
          })
        : { id: existing.id }
      : await prisma.taxonomyTerm.create({
          data: { scheme: 'tech_category', code: top.code, label: top.label, sortOrder: topOrder },
        })
    for (const [subOrder, sub] of top.children.entries()) {
      await prisma.taxonomyTerm.upsert({
        where: { scheme_code: { scheme: 'tech_category', code: sub.code } },
        update: { parentId: parent.id },
        create: {
          scheme: 'tech_category',
          code: sub.code,
          label: sub.label,
          sortOrder: subOrder,
          parentId: parent.id,
          specTemplate: template(sub.spec),
        },
      })
    }
  }
  await prisma.taxonomyTerm.updateMany({
    where: { scheme: 'tech_category', code: { in: RETIRED }, parentId: null, children: { none: {} } },
    data: { active: false, sortOrder: 900 },
  })
  return new Map(
    (await prisma.taxonomyTerm.findMany({ where: { scheme: 'tech_category' } })).map((t) => [t.code, t.id]),
  )
}
