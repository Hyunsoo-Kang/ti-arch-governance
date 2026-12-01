import type { AgentRunInput } from '../application/ports.js'
import type { Script, ScriptContext } from './scripted-model.js'

/** 각본 모델의 기본 각본(E2E·시연). 도구 출력 모양은 contracts/agent-tools.md */

type Hit = { citation: string; type: string; title: string }

const hitsOf = (ctx: ScriptContext): Hit[] =>
  ctx.results.flatMap((r) =>
    r.tool === 'search_artifacts' ? ((r.output as { items?: Hit[] }).items ?? []) : [],
  )

const techsOf = (ctx: ScriptContext) =>
  ctx.results.flatMap((r) =>
    r.tool === 'check_technologies'
      ? ((r.output as { results?: { name: string; verdict: string; item?: string | null }[] }).results ?? [])
      : [],
  )

/** 요구사항에 나온 영문 기술 이름 후보(최대 10개) */
const techWords = (text: string): string[] =>
  [...new Set(text.match(/[A-Za-z][A-Za-z0-9.+#-]{1,30}/g) ?? [])]
    .filter((w) => !w.startsWith('scenario'))
    .slice(0, 10)

const claim = (statement: string, citations: string[]) => ({
  statement,
  rationale: '각본 모델이 도구 결과로 만든 시연용 권고입니다.',
  confidence: citations.length > 0 ? ('high' as const) : ('low' as const),
  citations,
})

function scoping(): Script {
  return {
    steps: [
      { tool: 'list_divisions', input: {} },
      { tool: 'find_projects', input: {} },
      {
        tool: 'propose_scope',
        input: (ctx: ScriptContext) => {
          const divisions = (ctx.results[0]?.output as { divisions?: { code: string }[] }).divisions ?? []
          const projects =
            (ctx.results[1]?.output as { projects?: { division: string; code: string }[] }).projects ?? []
          const project = projects[0]
          return {
            divisionCode: project?.division ?? divisions.find((d) => d.code !== 'COMMON')?.code ?? 'COMMON',
            ...(project ? { projectCode: project.code } : {}),
            reason: '요구사항의 업무와 가장 가까운 부문·프로젝트입니다.',
          }
        },
      },
    ],
  }
}

function research(input: AgentRunInput): Script {
  const text = input.parts.flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('\n')
  return {
    steps: [
      {
        tool: 'search_artifacts',
        input: { query: '', types: ['PRN', 'BSL', 'ADR', 'REV', 'CMP'], limit: 20 },
      },
      {
        tool: 'check_technologies',
        input: { names: techWords(text).length > 0 ? techWords(text) : ['Linux'] },
      },
      {
        tool: 'submit_advice',
        input: (ctx: ScriptContext) => {
          const hits = hitsOf(ctx)
          const of = (type: string) => hits.filter((h) => h.type === type).slice(0, 3)
          return {
            summary: '승인된 거버넌스 데이터를 근거로 정리한 권고입니다.',
            ...(hits.length === 0 ? { scopeNote: '근거가 부족해 일반적 조언만 할 수 있습니다.' } : {}),
            principles: of('PRN').map((h) => claim(`${h.title}을(를) 적용합니다.`, [h.citation])),
            technologies: techsOf(ctx).map((t) => ({
              ...claim(t.name, t.item ? [t.item] : []),
              stance: t.verdict === 'forbidden' || t.verdict === 'sunset_overdue' ? 'avoid' : 'recommend',
              technology: t.name,
            })),
            decisions: of('ADR').map((h) => claim(`${h.title} 결정을 참고합니다.`, [h.citation])),
            similar: [...of('REV'), ...of('CMP')].map((h) =>
              claim(`${h.title}의 지적·판정을 참고합니다.`, [h.citation]),
            ),
            risks: [claim('운영 이관 일정과 데이터 이관 범위를 먼저 확인해야 합니다.', [])],
          }
        },
      },
    ],
  }
}

function draftCheck(): Script {
  return {
    steps: [
      { tool: 'search_artifacts', input: { query: '', types: ['PRN', 'BSL'], limit: 10 } },
      {
        tool: 'submit_findings',
        input: (ctx: ScriptContext) => {
          const ground = hitsOf(ctx).find((h) => h.type === 'BSL') ?? hitsOf(ctx)[0]
          return {
            findings: ground
              ? [
                  {
                    category: 'missing_ground',
                    location: 'grounds',
                    message: `${ground.title}을(를) 근거로 넣으면 결재 검토가 쉬워집니다.`,
                    citations: [ground.citation],
                    suggestedGround: ground.citation.split(' ')[0],
                  },
                ]
              : [],
          }
        },
      },
    ],
  }
}

const byPhase = (input: AgentRunInput): Script =>
  input.submitTool === 'propose_scope'
    ? scoping()
    : input.submitTool === 'submit_findings'
      ? draftCheck()
      : research(input)

export const SCENARIOS: Record<string, (input: AgentRunInput) => Script> = {
  default: byPhase,
  /** 지어낸·권한 밖 인용을 섞는다(US2 시연) */
  ungrounded: (input) =>
    input.submitTool !== 'submit_advice'
      ? byPhase(input)
      : {
          steps: [
            {
              tool: 'submit_advice',
              input: {
                summary: '근거 없는 권고',
                principles: [claim('없는 기준선을 따릅니다.', ['BSL-TA-9999@v1 #1'])],
                technologies: [],
                decisions: [],
                similar: [],
                risks: [],
              },
            },
          ],
        },
  /** 기본 제공자 실패 → 대체 제공자(US7 시연) */
  'provider-down': (input) => ({ ...byPhase(input), primaryFailure: 'provider_error' }),
}
