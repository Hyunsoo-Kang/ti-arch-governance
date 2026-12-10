/**
 * 064 고객사 솔루션 전환 제약과 시스템별 전환 가능 범위.
 * 판정 칸은 업체 회신(예·아니오·확인 중), 계산 결과는 가능·불가·미정이다.
 */

export const ANSWERS = ['yes', 'no', 'checking'] as const
export type Answer = (typeof ANSWERS)[number]

export const VERDICTS = ['ok', 'blocked', 'unknown'] as const
export type Verdict = (typeof VERDICTS)[number]

export const JDKS = ['8', '11', '17', '21', '25'] as const
export type Jdk = (typeof JDKS)[number]

/** Spring Boot 3이 요구하는 JDK */
const BOOT3_JDKS: readonly Jdk[] = ['17', '21', '25']

export interface SolutionAnswers {
  jdk: Record<Jdk, Answer>
  javax: Answer
  jakarta: Answer
  integrationChange: Answer
  ipBound: Answer
  macBound: Answer
  hostBound: Answer
  reissueOnServerChange: Answer
  containerSupport: Answer
}

/** 계산에 쓰는 솔루션(이름은 '확인 중'·'불가' 원인을 보여 주는 데 쓴다) */
export interface SolutionFacts extends SolutionAnswers {
  id: string
  name: string
}

export interface VerdictWithCause {
  verdict: Verdict
  /** 불가를 만든 솔루션 이름 */
  blockedBy: string[]
  /** 미정을 만든 솔루션 이름 */
  checking: string[]
}

export interface SystemTransition {
  solutionCount: number
  jdk: Record<Jdk, VerdictWithCause>
  boot3: VerdictWithCause
  boot2: VerdictWithCause
  container: VerdictWithCause
  /** 서버 교체 시 재발급이 필요한 솔루션(재발급 칸 '예') */
  reissue: string[]
  /** 재발급 칸이 '확인 중'인데 IP·MAC·호스트명 종속이 '예'라 재발급이 필요해 보이는 솔루션 */
  reissuePresumed: string[]
  /** 재개발 시 연동 방식이 바뀌는 솔루션 */
  integrationChange: string[]
  /** 그 시스템 솔루션들의 '확인 중' 칸 수 */
  unknownCount: number
}

const fromAnswer = (answer: Answer): Verdict =>
  answer === 'yes' ? 'ok' : answer === 'no' ? 'blocked' : 'unknown'

/** 솔루션 하나의 컨테이너 판정(명세 2의 판정표) */
export function containerVerdict(s: SolutionAnswers): Verdict {
  const bindings = [s.ipBound, s.macBound, s.hostBound]
  const anyBound = bindings.includes('yes')
  const allFree = bindings.every((b) => b === 'no')
  if (s.containerSupport === 'yes') return 'ok'
  if (s.containerSupport === 'no') return anyBound ? 'blocked' : allFree ? 'ok' : 'unknown'
  return allFree ? 'ok' : 'unknown'
}

/** 솔루션별 판정을 합친다: 하나라도 불가면 불가, 아니고 하나라도 미정이면 미정 */
export function combine(parts: readonly { name: string; verdict: Verdict }[]): VerdictWithCause {
  const blockedBy = parts.filter((p) => p.verdict === 'blocked').map((p) => p.name)
  const checking = parts.filter((p) => p.verdict === 'unknown').map((p) => p.name)
  return {
    verdict: blockedBy.length > 0 ? 'blocked' : checking.length > 0 ? 'unknown' : 'ok',
    blockedBy,
    checking,
  }
}

/** '확인 중' 칸 수(판정 칸만) */
export function unknownCountOf(s: SolutionAnswers): number {
  return [
    ...JDKS.map((j) => s.jdk[j]),
    s.javax,
    s.jakarta,
    s.integrationChange,
    s.ipBound,
    s.macBound,
    s.hostBound,
    s.reissueOnServerChange,
    s.containerSupport,
  ].filter((a) => a === 'checking').length
}

/**
 * 시스템의 전환 가능 범위. 솔루션이 없으면 null(가능으로 보지 않는다 — 제약을 모르는 것이다)
 */
export function systemTransition(solutions: readonly SolutionFacts[]): SystemTransition | null {
  if (solutions.length === 0) return null
  const by = (pick: (s: SolutionFacts) => Verdict) =>
    combine(solutions.map((s) => ({ name: s.name, verdict: pick(s) })))
  const jdk = Object.fromEntries(JDKS.map((j) => [j, by((s) => fromAnswer(s.jdk[j]))])) as Record<
    Jdk,
    VerdictWithCause
  >
  return {
    solutionCount: solutions.length,
    jdk,
    boot3: boot3Of(
      by((s) => fromAnswer(s.jakarta)),
      BOOT3_JDKS.map((j) => jdk[j]),
    ),
    boot2: by((s) => fromAnswer(s.javax)),
    container: by(containerVerdict),
    reissue: solutions.filter((s) => s.reissueOnServerChange === 'yes').map((s) => s.name),
    reissuePresumed: solutions
      .filter(
        (s) => s.reissueOnServerChange === 'checking' && [s.ipBound, s.macBound, s.hostBound].includes('yes'),
      )
      .map((s) => s.name),
    integrationChange: solutions.filter((s) => s.integrationChange === 'yes').map((s) => s.name),
    unknownCount: solutions.reduce((sum, s) => sum + unknownCountOf(s), 0),
  }
}

/** Boot 3 = jakarta 판정 + JDK 17 이상 중 하나는 가능해야 한다 */
function boot3Of(jakarta: VerdictWithCause, modernJdks: readonly VerdictWithCause[]): VerdictWithCause {
  if (jakarta.verdict === 'blocked') return jakarta
  if (modernJdks.some((j) => j.verdict === 'ok')) return jakarta
  if (modernJdks.every((j) => j.verdict === 'blocked'))
    return {
      verdict: 'blocked',
      blockedBy: [...new Set(modernJdks.flatMap((j) => j.blockedBy))],
      checking: jakarta.checking,
    }
  return {
    verdict: 'unknown',
    blockedBy: [],
    checking: [...new Set([...jakarta.checking, ...modernJdks.flatMap((j) => j.checking)])],
  }
}

/** 가능한 가장 높은 JDK(없으면 null) */
export function highestJdk(transition: Pick<SystemTransition, 'jdk'>): Jdk | null {
  return [...JDKS].reverse().find((j) => transition.jdk[j].verdict === 'ok') ?? null
}
