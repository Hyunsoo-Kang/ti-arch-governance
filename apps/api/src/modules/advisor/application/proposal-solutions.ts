import type { SolutionView, TransitionView } from '../../system-stack/index.js'

/**
 * 064 제안 초안의 `<solutions>` 블록: 프로젝트 시스템별 전환 가능 범위와 그 시스템들이 쓰는 고객사 솔루션 제약.
 * 넘치면 우선순위가 낮은 솔루션(뒤쪽)부터 뺀다. 시스템 범위는 항상 넣는다
 */

export interface ProposalSolutionsInput {
  solutions: readonly SolutionView[]
  systems: readonly { id: string; name: string; transition: TransitionView | null }[]
}

export const SOLUTION_LIMITS = { chars: 20_000, systemsChars: 6_000 } as const

const ANSWER: Record<string, string> = { yes: '예', no: '아니오', checking: '확인 중' }
const PRIORITY: Record<string, string> = { high: '상', medium: '중', low: '하' }
const VERDICT: Record<string, string> = { ok: '가능', blocked: '불가', unknown: '미정' }

const cause = (v: { verdict: string; blockedBy: string[]; checking: string[] }) =>
  v.verdict === 'blocked'
    ? `불가(${v.blockedBy.join(', ')})`
    : v.verdict === 'unknown'
      ? `미정(확인 중: ${v.checking.join(', ')})`
      : '가능'

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text)

export function transitionLine(name: string, t: TransitionView | null): string {
  if (!t) return `- ${name}: 솔루션 제약 기록 없음(판정하지 않음)`
  const jdk = (['ok', 'unknown', 'blocked'] as const)
    .map((verdict) => {
      const versions = t.jdk.filter((j) => j.verdict === verdict).map((j) => j.version)
      return versions.length > 0 ? `${VERDICT[verdict]} ${versions.join('·')}` : ''
    })
    .filter(Boolean)
    .join(' / ')
  return [
    `- ${name}: JDK ${jdk}`,
    `Spring Boot 3 ${cause(t.boot3)}`,
    `Boot 2.x 유지 ${cause(t.boot2)}`,
    `컨테이너 ${cause(t.container)}`,
    ...(t.reissue.length > 0 ? [`서버 교체 시 재발급 필요: ${t.reissue.join(', ')}`] : []),
    ...(t.reissuePresumed.length > 0 ? [`재발급 추정(종속): ${t.reissuePresumed.join(', ')}`] : []),
    ...(t.integrationChange.length > 0 ? [`연동 변경: ${t.integrationChange.join(', ')}`] : []),
    `확인 중 칸 ${t.unknownCount}`,
  ].join(' · ')
}

export function solutionBlock(s: SolutionView): string {
  const name = [s.technology.name, s.productVersion].filter(Boolean).join(' ')
  const head = [
    `- ${s.priority ? `[우선순위 ${PRIORITY[s.priority]}] ` : ''}${name}${s.vendor ? ` (${s.vendor})` : ''}${s.activex ? ' · ActiveX' : ''}`,
    `사용: ${
      s.systems
        .filter((x) => !x.otherClient)
        .map((x) => x.name)
        .join(', ') || '-'
    }`,
  ].join(' — ')
  const a = (v: string) => ANSWER[v] ?? v
  const lines = [
    head,
    `  JDK 8 ${a(s.jdk8)} · 11 ${a(s.jdk11)} · 17 ${a(s.jdk17)} · 21 ${a(s.jdk21)} · 25 ${a(s.jdk25)} · javax ${a(s.javax)} · jakarta ${a(s.jakarta)}`,
    `  재개발: 권장 버전 ${s.recommendedVersion ?? '-'} · 연동 변경 ${a(s.integrationChange)}${s.integrationNote ? `(${s.integrationNote})` : ''}`,
    `  라이선스: 기준 ${s.licenseBasis ?? '-'} · IP 종속 ${a(s.ipBound)} · MAC 종속 ${a(s.macBound)} · 호스트명 종속 ${a(s.hostBound)} · 서버 변경 시 재발급 ${a(s.reissueOnServerChange)} · 컨테이너 지원 ${a(s.containerSupport)} · 증설 ${s.scaleOutBasis ?? '-'}`,
    ...(s.note ? [`  비고: ${s.note}`] : []),
    ...(s.source ? [`  출처: ${s.source}`] : []),
  ]
  return lines.join('\n')
}

export function renderSolutions(
  input: ProposalSolutionsInput,
  limits: { chars: number; systemsChars: number } = SOLUTION_LIMITS,
): { text: string; kept: number; dropped: number } {
  if (input.solutions.length === 0) return { text: '', kept: 0, dropped: 0 }
  const systems = clip(
    input.systems.map((s) => transitionLine(s.name, s.transition)).join('\n'),
    limits.systemsChars,
  )
  const blocks: string[] = []
  let size = systems.length
  for (const s of input.solutions) {
    const block = solutionBlock(s)
    if (size + block.length + 1 > limits.chars) break
    blocks.push(block)
    size += block.length + 1
  }
  const text = [
    '<solutions>',
    '## 시스템별 전환 가능 범위(가능·불가·미정, 괄호는 원인 솔루션)',
    systems,
    '',
    '## 솔루션(업체 회신: 예·아니오·확인 중)',
    ...blocks,
    '</solutions>',
  ].join('\n')
  return { text, kept: blocks.length, dropped: input.solutions.length - blocks.length }
}
