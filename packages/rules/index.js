// API(검증)와 웹(입력 제한·안내)이 함께 지키는 규칙. 빌드 없이 두 앱이 그대로 읽도록 순수 ESM으로 둔다.
// 값을 바꾸면 두 앱이 같이 바뀐다 — 앱 안에 같은 숫자를 다시 적지 않는다(헌장 설계 원칙 1).

/** 산출물·지적·시정 조치 제목, 원칙·기준선 이름, ADR 대안 이름 */
export const TITLE_MAX = 120
/** 사유·의견·메모 최소 길이(반려·재검토 완료·예외·자체 판단 등) */
export const REASON_MIN = 10
/** 사유·의견·메모 최대 길이 */
export const REASON_MAX = 2000
/** 지적·시정 조치 본문, ADR 대안 설명 */
export const ITEM_BODY_MAX = 5000
/** 문서 본문 필드(ADR 배경·결정 근거, 기준선 개요, 원칙 항목) */
export const DOCUMENT_TEXT_MAX = 10000
/** 게이트 리뷰 요약 */
export const REVIEW_SUMMARY_MAX = 20000
/** ADR·게이트 리뷰에 고를 수 있는 기술 수 */
export const TECHNOLOGIES_MAX = 30
/** ADR 대안 수 */
export const ADR_OPTIONS_MAX = 10
/** ADR·게이트 리뷰 근거 인용 수 */
export const GROUNDS_MAX = 30

/**
 * ADR 근거로 넣을 수 있는 인용 모양: 원칙 버전(PRN-…@vN), 또는 기준선 항목(BSL-…@vN #n).
 * ADR 쓰기 검증과 AI 권고·초안 점검의 근거 제안이 같은 규칙을 쓴다.
 * @param {string} code 산출물 코드
 * @param {boolean} hasItem 항목 번호(#n)가 붙었는지
 */
export function isAdrGroundShape(code, hasItem) {
  if (code.startsWith('PRN-')) return !hasItem
  if (code.startsWith('BSL-')) return hasItem
  return false
}
/** 요구사항 번호: 원칙 이름 맨 앞 `[번호]` */
export const REQUIREMENT_ID_PATTERN = /^\[([^\]]{1,40})\]/

/**
 * 요구사항 원칙(061): 고객사 범위이고 이름이 `[번호]`로 시작한다. 이런 원칙만 대응 전략을 둔다.
 * @param {string} name 원칙 이름
 * @param {string} scopeKind 적용 범위 종류(common·divisions·clients)
 */
export function isRequirementPrinciple(name, scopeKind) {
  return scopeKind === 'clients' && REQUIREMENT_ID_PATTERN.test(name.trim())
}

/** 대응 전략(061) 상한 */
export const RESPONSE_LIMITS = { goal: 300, title: 100, detail: 300, rows: 12 }

/** 제안서 목차(072) 상한. 단계는 장·절·항 셋까지 */
export const OUTLINE_LIMITS = {
  rows: 150,
  title: 120,
  gist: 300,
  principles: 60,
  levels: 3,
  instruction: 500,
}

/**
 * 목차 항목의 제안서 내용(072). 장표 하나는 pageLines줄까지가 알맞고, 넘으면 (1/2)·(2/2)로 나눈다.
 * lines는 사람이 고칠 때의 상한이다
 */
export const OUTLINE_CONTENT_LIMITS = {
  catchphrase: 80,
  pages: 8,
  topic: 80,
  pageLines: 6,
  lines: 20,
  line: 200,
  rowsPerRun: 80,
}

/**
 * 줄이 많은 장표를 고르게 나눈다. 소주제는 그대로 이어 간다.
 * @param {readonly { topic: string, lines: readonly string[] }[]} pages
 * @returns {{ topic: string, lines: string[] }[]}
 */
export function splitOutlinePages(pages) {
  return pages.flatMap(({ topic, lines }) => {
    const parts = Math.max(1, Math.ceil(lines.length / OUTLINE_CONTENT_LIMITS.pageLines))
    const size = Math.ceil(lines.length / parts)
    return Array.from({ length: parts }, (_, i) => ({
      topic,
      lines: lines.slice(i * size, (i + 1) * size),
    }))
  })
}

/**
 * 장표가 둘 이상일 때 제목 뒤에 붙는 표시: ' (1/2)'
 * @param {number} index
 * @param {number} total
 */
export const outlinePageMark = (index, total) => (total > 1 ? ` (${index + 1}/${total})` : '')

/**
 * 내용을 쓰는 줄: 아래 줄이 없는 끝 항목
 * @template {{ level: number }} T
 * @param {readonly T[]} rows
 * @returns {T[]}
 */
export const outlineLeaves = (rows) => rows.filter((r, i) => (rows[i + 1]?.level ?? 0) <= r.level)

/**
 * 장마다 끝 항목의 장표 수(0이면 아직 안 씀). 제안서 진행을 그릴 때 쓴다(072).
 * @template {{ id: string, level: number, title: string }} T
 * @param {readonly T[]} rows
 * @param {(row: T) => number} pagesOf
 */
export function outlineChapters(rows, pagesOf) {
  const leaves = new Set(outlineLeaves(rows))
  const chapters = []
  for (const row of rows) {
    if (row.level === 1 || chapters.length === 0) chapters.push({ id: row.id, title: row.title, items: [] })
    if (leaves.has(row)) chapters.at(-1).items.push(pagesOf(row))
  }
  return chapters
}

/** RFP가 목차를 정하지 않았을 때 시작하는 기본 목차(072) */
export const DEFAULT_OUTLINE = [
  { level: 1, title: '제안 개요' },
  { level: 2, title: '제안 배경 및 목적' },
  { level: 2, title: '제안 범위' },
  { level: 2, title: '제안의 특징 및 기대 효과' },
  { level: 1, title: '제안업체 일반' },
  { level: 2, title: '일반 현황 및 주요 사업' },
  { level: 2, title: '유사 사업 수행 실적' },
  { level: 1, title: '사업 수행 부문' },
  { level: 2, title: '추진 전략 및 방법론' },
  { level: 2, title: '목표 시스템 구성' },
  { level: 2, title: '요구사항별 구현 방안' },
  { level: 2, title: '이행 및 테스트 방안' },
  { level: 1, title: '사업 관리 부문' },
  { level: 2, title: '추진 조직 및 인력 투입 계획' },
  { level: 2, title: '추진 일정' },
  { level: 2, title: '품질·위험·보안 관리' },
  { level: 1, title: '지원 부문' },
  { level: 2, title: '교육 및 기술 이전' },
  { level: 2, title: '유지보수 및 운영 지원' },
]

/**
 * 목차 번호(072): 1 · 1.1 · 1.1.1. 줄의 단계는 앞 줄보다 하나까지만 깊다고 본다.
 * @param {readonly { level: number }[]} rows
 * @returns {string[]}
 */
export function outlineNumbers(rows) {
  const counts = []
  return rows.map(({ level }) => {
    counts.length = Math.min(counts.length, level)
    while (counts.length < level) counts.push(0)
    counts[level - 1] += 1
    return counts.join('.')
  })
}

/** ADR 목록형 필드(결과·후속 조치) 줄 수와 한 줄 길이 */
export const ADR_LINES_MAX = 20
export const ADR_LINE_MAX = 500
/** 증빙·관련 링크(리뷰·점검·시정 조치): 이름·주소 길이와 주소 모양 */
export const LINK_NAME_MAX = 80
export const LINK_URL_MAX = 500
export const EVIDENCE_URL_PATTERN = /^https?:\/\/\S+$/
/** @param {string} url */
export const isEvidenceUrl = (url) => EVIDENCE_URL_PATTERN.test(url)
/** 분류 항목 이름·코드 길이 */
export const TERM_LABEL_MAX = 50
export const TERM_CODE_MAX = 40
/** 기준선 항목 설명 길이 */
export const BASELINE_ITEM_DESCRIPTION_MAX = 2000
/** 점검 항목·시정 조치 증빙 링크와 인용 수 */
export const EVIDENCE_LINKS_MAX = 5
export const EVIDENCE_CITATIONS_MAX = 5
/** 점검 기술 목록에서 뺄 때 사유 길이 */
export const REMOVE_REASON_MIN = 5
export const REMOVE_REASON_MAX = 500
/** 시스템·기술 이름 */
export const SYSTEM_NAME_MAX = 80
export const TECH_NAME_MAX = 120
/** 댓글 본문 */
export const COMMENT_BODY_MAX = 4000
/** AI 권고 요구사항 */
export const AI_REQUIREMENT_MAX = 30000
/** 점검 템플릿 항목 수와 결재 단계 수 */
export const TEMPLATE_ITEMS_MAX = 50
export const TEMPLATE_STAGES_MAX = 5
/** 산출물 요약(목록·검색에 보이는 한 줄) */
export const SUMMARY_MAX = 1000
/** 기준선 항목 수준 중 대체 항목이 될 수 있는 것과, 대체 항목이 없으면 경고하는 것(퇴출 중) */
export const REPLACEMENT_LEVELS = ['standard', 'allowed', 'assess']
export const RETIRING_LEVELS = ['sunset', 'prohibited']

const DAY_MS = 86_400_000

/** 두 달력 날짜(YYYY-MM-DD) 사이 일수: to − from. 시간대와 무관하다(날짜끼리만 뺀다) */
export function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

/** 산출물 종류별 웹 화면 경로 */
export const ARTIFACT_SECTIONS = {
  PRN: '/principles',
  BSL: '/baselines',
  ADR: '/adrs',
  REV: '/reviews',
  CMP: '/compliance',
}

/**
 * API가 알림·할 일·검색 결과에 싣는 웹 링크. 웹 라우트 표(apps/web shared/lib/routes)도 이것을 쓴다 —
 * 화면 경로가 바뀌면 여기 한 곳만 고친다.
 */
export const webLinks = {
  artifact: (type, code) => `${ARTIFACT_SECTIONS[type]}/${code}`,
  finding: (reviewCode, no) => `/reviews/${reviewCode}?finding=${no}`,
  action: (assessmentCode, no) => `/compliance/${assessmentCode}?action=${no}`,
  advisor: (requestId) => `/advisor/${requestId}`,
  user: (userId) => `/admin/users/${userId}`,
  complianceTemplate: (templateId) => `/admin/compliance-templates?template=${templateId}`,
  reviewGate: (gateId) => `/admin/review-gates?gate=${gateId}`,
}

/** AI 권고 첨부: 파일 하나 최대 크기(바이트)와 요청당 파일 수 */
export const ATTACHMENT_MAX_BYTES = 20 * 1024 * 1024
export const ATTACHMENT_PER_REQUEST = 5
/** 기술 대화: 질문 길이와 질문에 붙이는 맥락 칩 수 */
export const CHAT_QUESTION_MAX = 4000
export const CHAT_CONTEXT_CHIPS_MAX = 3
/** 대화 질문이 이 수를 넘으면 새 대화를 권한다(막지는 않음) */
export const CHAT_LONG_CONVERSATION_TURNS = 30

/** 컴플라이언스 자체 예외 최대 기간(개월) */
export const EXCEPTION_MAX_MONTHS = 12

/** 날짜(YYYY-MM-DD) + n개월. 월말을 넘으면 그 달 마지막 날로 맞춘다(1월 31일 + 1개월 = 2월 28·29일) */
export function addMonths(date, months) {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target.toISOString().slice(0, 10)
}

/** 자가 점검 응답별로 기대하는 판정 */
const EXPECTED_JUDGMENTS = {
  met: ['compliant'],
  unmet: ['noncompliant', 'exception'],
  na: ['na'],
}

/** 자가 점검과 판정이 다른지: 둘 다 있고 기대 판정과 다를 때 */
export function judgmentDiffers(answer, value) {
  return answer !== null && value !== null && !EXPECTED_JUDGMENTS[answer].includes(value)
}
