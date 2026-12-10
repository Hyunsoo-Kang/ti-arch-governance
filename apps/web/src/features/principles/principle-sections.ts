import type { Schemas } from '@tig/api-client'

type Actionable = Schemas['PrincipleActionableDto']

/** 실행형(`principle@2`) 구역을 글 한 칸씩 펼친 키. 비교·충돌 대화상자가 쓴다 */
export const SECTION_KEYS = [
  'statement',
  'problem',
  'benefits',
  'dos',
  'donts',
  'checks',
  'conditions',
  'process',
  'organization',
  'technology',
  'cost',
  'response',
] as const
export type SectionKey = (typeof SECTION_KEYS)[number]

/** 이전 형식 필드가 옮겨 가는 구역(010 data-model @1 → @2) */
export const V1_FIELD_OF: Partial<Record<SectionKey, 'statement' | 'rationale' | 'implications'>> = {
  statement: 'statement',
  problem: 'rationale',
  dos: 'implications',
}

const bullets = (items: string[]) => items.map((item) => `• ${item}`).join('\n')
const numbered = (items: string[]) => items.map((item, i) => `${i + 1}. ${item}`).join('\n')
const pair = (a: string, b: string) => (a && b ? `${a}: ${b}` : a || b)

/** 대응 전략을 비교용 글 한 칸으로 */
export function responseLines(r: Actionable['response']): string {
  return [
    ...(r.goal ? [`목표: ${r.goal}`] : []),
    ...r.strategies.map((x) => `• 전략 ${pair(x.title, x.detail)}`),
    ...r.tasks.map((x) => `• Task ${pair(x.title, x.detail)}`),
    ...r.risks.map((x) => `• 위험 ${x.risk} → ${x.mitigation}`),
  ].join('\n')
}

export function v2Texts(a: Actionable): Record<SectionKey, string> {
  return {
    statement: a.statement,
    problem: a.problem,
    benefits: bullets(a.benefits),
    dos: bullets(a.dos),
    donts: bullets(a.donts),
    checks: numbered(a.checks),
    conditions: a.exceptions.conditions,
    process: a.exceptions.process,
    organization: a.impacts.organization,
    technology: a.impacts.technology,
    cost: a.impacts.cost,
    response: responseLines(a.response),
  }
}

interface VersionLike {
  bodySchema: 'principle@1' | 'principle@2'
  statement: string
  rationale: string
  implications: string
  actionable: Actionable | null
}

export function isActionable(v: VersionLike): v is VersionLike & { actionable: Actionable } {
  return v.bodySchema === 'principle@2' && v.actionable !== null
}

/** 버전의 구역 글. 이전 형식은 대응 구역(서술→원칙, 근거→문제, 시사점→한다)에만 글이 있다 */
function sectionTexts(v: VersionLike): Partial<Record<SectionKey, string>> {
  if (isActionable(v)) return v2Texts(v.actionable)
  return { statement: v.statement, problem: v.rationale, dos: v.implications }
}

/** 두 버전을 대응 구역끼리 맞춘 비교 칸. 라벨은 형식이 다르면 `이전 ↔ 이후`로 붙인다 */
export function alignedSections(
  left: VersionLike,
  right: VersionLike,
  label: (key: SectionKey, actionable: boolean) => string,
  pair: (before: string, after: string) => string,
): { key: SectionKey; label: string; before: string; after: string }[] {
  const a = sectionTexts(left)
  const b = sectionTexts(right)
  return SECTION_KEYS.filter((key) => key in a || key in b).map((key) => {
    const before = label(key, isActionable(left))
    const after = label(key, isActionable(right))
    return {
      key,
      label: before === after ? after : pair(before, after),
      before: a[key] ?? '',
      after: b[key] ?? '',
    }
  })
}
