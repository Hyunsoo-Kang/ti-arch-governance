import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'
import { ProjectService } from '../../taxonomy/index.js'
import {
  type StackComponentView,
  SystemStackService,
  type SystemStackView,
} from '../../system-stack/index.js'
import { CURRENT_SYSTEM_CONCERN, type StoredClaim } from '../domain/advice.js'
import type { AgentPart } from './ports.js'
import { citationBase } from './tools/tool-kit.js'

/** 현행 위험으로 시스템이 직접 내는 주장 수(가장 급한 것부터) */
const MAX_SYSTEM_CLAIMS = 10
/** 프로젝트 시스템까지 합쳐 읽는 시스템 수 — 큰 프로젝트도 입력이 끝없이 늘지 않게 */
const MAX_SCOPE_SYSTEMS = 10

export interface CurrentState {
  /** AI에게 주는 <current_systems> 블록(고른 시스템이 없으면 null) */
  part: AgentPart | null
  /** 시스템이 결정적으로 만든 현행 위험(기준선 위반은 인용, 기술 동향은 사실로) */
  claims: Omit<StoredClaim, 'key'>[]
  /** 시스템이 붙인 기준선 인용 — 인용 검증의 seen에 더한다 */
  seen: string[]
}

type Finding = { severity: number; system: string; component: StackComponentView }

/**
 * 047 현행 시스템: 서버 구성(045)을 읽어 AI 입력 블록과 현행 위험 주장을 만든다.
 * 사내 기록이 하나도 없어도 기준선·기술 동향만으로 근거 있는 주장이 나온다.
 * 그사이 볼 수 없게 된 시스템은 조용히 빠진다(요청 때 이미 확인했다).
 */
@Injectable()
export class CurrentStateReader {
  constructor(
    @Inject(SystemStackService) private readonly stacks: SystemStackService,
    @Inject(ProjectService) private readonly projects: ProjectService,
  ) {}

  /**
   * RFP는 프로젝트 단위라 프로젝트에 묶인 시스템을 먼저 읽고, 따로 고른 시스템을 더한다(047).
   * 프로젝트가 없으면(사전영업 등) 고른 시스템만
   */
  async read(
    actor: Subject,
    systemIds: readonly string[],
    projectId: string | null = null,
  ): Promise<CurrentState> {
    const fromProject = projectId ? await this.projects.systemIdsOf(projectId) : []
    const ids = [...new Set([...fromProject, ...systemIds])].slice(0, MAX_SCOPE_SYSTEMS)
    const stacks: SystemStackView[] = []
    for (const id of ids) {
      const stack = await orNullIfMissing(this.stacks.get(actor, id))
      if (stack) stacks.push(stack)
    }
    if (stacks.length === 0) return { part: null, claims: [], seen: [] }
    const findings = stacks
      .flatMap((s) =>
        s.servers.flatMap((v) =>
          v.components.map((component) => ({
            severity: severityOf(component),
            system: s.system.name,
            component,
          })),
        ),
      )
      .filter((f) => f.severity > 0)
      // 같은 버전이 여러 서버에 깔려 있어도 시스템마다 한 번만 짚는다
      .filter(
        (f, i, all) =>
          all.findIndex(
            (o) =>
              o.system === f.system &&
              o.component.technology.id === f.component.technology.id &&
              o.component.version === f.component.version,
          ) === i,
      )
      .sort((a, b) => b.severity - a.severity)
      .slice(0, MAX_SYSTEM_CLAIMS)
    return {
      part: {
        type: 'text',
        text: `<current_systems>\n${stacks.map(describe).join('\n')}\n</current_systems>`,
      },
      claims: findings.map(claimOf),
      seen: findings.flatMap((f) =>
        f.component.violation && f.component.baseline ? [citationBase(f.component.baseline.citation)] : [],
      ),
    }
  }
}

/** 급한 순서: 금지 > 퇴출 예정 > 지원 종료 > 취약점 > 지원 종료 임박. 0이면 위험 아님 */
function severityOf(c: StackComponentView): number {
  if (c.violation) return c.baseline?.level === 'prohibited' ? 5 : 4
  if (c.intel?.cycle?.state === 'eol') return 3
  if ((c.intel?.vulnerabilities.total ?? 0) > 0) return 2
  if (c.intel?.cycle?.state === 'soon') return 1
  return 0
}

/** 구성 요소 하나의 공개 정보 사실(기술 동향) */
export function intelFacts(c: Pick<StackComponentView, 'intel'>): string[] {
  const intel = c.intel
  if (!intel) return []
  const facts: string[] = []
  const cycle = intel.cycle
  if (cycle?.eolFrom && (cycle.state === 'eol' || cycle.state === 'soon'))
    facts.push(
      `${cycle.name} 지원 ${cycle.state === 'eol' ? '종료' : '종료 예정'} ${cycle.eolFrom} (endoflife.date)`,
    )
  const vulns = intel.vulnerabilities
  if (vulns.total > 0) {
    const worst = (['CRITICAL', 'HIGH', 'MODERATE', 'LOW'] as const).find((s) => vulns.bySeverity[s] > 0)
    facts.push(`알려진 취약점 ${vulns.total}건${worst ? `(가장 심각 ${worst})` : ''} (osv.dev)`)
  }
  if (intel.latestVersion)
    facts.push(
      `최신 버전 ${intel.latestVersion}${intel.latestReleasedOn ? ` (${intel.latestReleasedOn})` : ''}`,
    )
  return facts
}

function claimOf({ system, component: c }: Finding): Omit<StoredClaim, 'key'> {
  const name = `${c.technology.name} ${c.version}`
  const rule = c.violation ? c.baseline : null
  const statement = rule
    ? `${system}의 ${name}은(는) 부문 기준선에서 ${rule.level === 'prohibited' ? '금지' : '퇴출 예정'}입니다.`
    : `${system}의 ${name}은(는) ${c.intel?.cycle?.state === 'eol' ? '지원이 끝났습니다' : c.intel?.cycle?.state === 'soon' ? '곧 지원이 끝납니다' : '알려진 취약점이 있습니다'}.`
  const rationale = rule
    ? `${rule.baseline} ${rule.citation}: ${rule.versionLabel}${rule.sunsetOn ? ` · 기한 ${rule.sunsetOn}` : ''}${rule.description ? ` — ${rule.description}` : ''}`
    : '시스템 서버 구성과 기술 동향(공개 출처)을 대조했습니다.'
  return {
    statement,
    rationale,
    confidence: 'high',
    technology: { id: c.technology.id, name: c.technology.name, version: c.version },
    stance: 'avoid',
    ...(rule
      ? {
          basis: 'baseline' as const,
          baselineVerdict: {
            status:
              rule.level === 'prohibited'
                ? ('forbidden' as const)
                : rule.sunsetPassed
                  ? ('sunset_overdue' as const)
                  : ('sunset' as const),
            item: rule.citation,
            versions: rule.versionLabel,
          },
        }
      : {}),
    conflict: false,
    citations: rule ? [{ ref: rule.citation, verdict: 'removed' }] : [],
    sourceRefs: [],
    grounded: false,
    concern: CURRENT_SYSTEM_CONCERN,
    facts: intelFacts(c),
  }
}

/** AI 입력: 시스템마다 서버와 구성 요소 버전, 시스템이 이미 판정한 것 */
function describe(stack: SystemStackView): string {
  const lines = [`## ${stack.system.name} (${stack.system.division.name})`]
  if (stack.servers.length === 0) lines.push('- 서버 구성 기록 없음')
  for (const s of stack.servers) {
    const parts = s.components.map((c) => {
      const marks = [
        c.violation && c.baseline ? `기준선 ${c.baseline.level} ${c.baseline.citation}` : null,
        ...intelFacts(c),
      ].filter(Boolean)
      return `${c.technology.name} ${c.version}${marks.length > 0 ? ` [${marks.join('; ')}]` : ''}`
    })
    lines.push(`- ${s.role}/${s.environment} ${s.name} ×${s.count}: ${parts.join(', ') || '구성 요소 없음'}`)
  }
  return lines.join('\n')
}
