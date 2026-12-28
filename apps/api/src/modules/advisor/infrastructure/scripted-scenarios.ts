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

const claim = (statement: string, citations: string[], concern?: string) => ({
  statement,
  rationale:
    citations.length > 0
      ? '각본 모델이 도구 결과로 만든 시연용 권고입니다.'
      : '사내 근거 없음 — 일반 지식. 각본 모델의 시연용 권고입니다.',
  confidence: citations.length > 0 ? ('high' as const) : ('low' as const),
  citations,
  ...(concern ? { concern } : {}),
})

/** <presales> 블록의 가정 key(A-n) */
const presalesAssumptions = (text: string): string[] => {
  const block = /<presales>([\s\S]*?)<\/presales>/.exec(text)?.[1] ?? ''
  return [...block.matchAll(/^- (A-\d+):/gm)].flatMap((m) => (m[1] ? [m[1]] : []))
}

/** 047 사전영업 각본: 질문·방향·가정 위주 */
function presalesAdvice(ctx: ScriptContext) {
  const hits = hitsOf(ctx)
  const adr = hits.find((h) => h.type === 'ADR')
  return {
    summary: '사전영업 단계라 확정 권고 대신 물어볼 것과 제안 방향을 정리했습니다.',
    current: [],
    directions: [
      {
        ...claim('현행 구조를 유지하고 화면·연계만 개선', [], '구조'),
        pros: ['비용과 기간이 적다', '운영 조직 변화가 적다'],
        cons: ['기술 부채가 남는다'],
      },
      {
        ...claim('핵심 업무부터 단계적으로 전환', adr ? [adr.citation] : [], '구조'),
        pros: ['위험을 나눠 진다'],
        cons: ['과도기 이중 운영 비용'],
      },
    ],
    questions: [
      claim('목표 오픈 시점과 무중단 전환이 필요한지 확인합니다.', [], '일정'),
      claim('현행 데이터 규모와 이관 범위를 확인합니다.', [], '데이터 이관'),
    ],
    assumptions: [
      claim('예산은 현행 유지보수 수준의 2배 이내로 가정합니다.', [], '예산'),
      claim('운영 DB는 기존 제품을 유지한다고 가정합니다.', [], 'DB'),
    ],
    risks: [claim('요구사항이 확정되지 않아 범위가 커질 수 있습니다.', [], '범위')],
    gaps: [claim('인증 방식(SSO 연계 여부)을 정해야 합니다.', [], '인증')],
  }
}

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
          if (text.includes('단계: 사전영업')) return presalesAdvice(ctx)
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
            risks: [claim('운영 이관 일정과 데이터 이관 범위를 먼저 확인해야 합니다.', [], '데이터 이관')],
            gaps: hits.length === 0 ? [claim('배치 처리 방식을 정해야 합니다.', [], '배치')] : [],
            assumptionChecks: presalesAssumptions(text).map((key, i) => ({
              key,
              status: i === 0 ? 'confirmed' : 'unknown',
              note: i === 0 ? '요구사항에 같은 내용이 있습니다.' : '요구사항에 언급이 없습니다.',
            })),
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
          const ground = hitsOf(ctx).find((h) => h.type === 'PRN') ?? hitsOf(ctx)[0]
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

type LayoutClaim = { key: string; section: string; stance?: string; verdict?: string }

/** 배치 입력의 <claims> 목록 */
const layoutClaims = (input: AgentRunInput): LayoutClaim[] => {
  const text = input.parts.flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('\n')
  const json = /<claims>\n([\s\S]*?)\n<\/claims>/.exec(text)?.[1]
  try {
    return json ? (JSON.parse(json) as LayoutClaim[]) : []
  } catch {
    return []
  }
}

const section = (id: string, title: string, child: string, extra: Record<string, unknown> = {}) => ({
  id,
  component: 'Section',
  title,
  child,
  ...extra,
})

/**
 * 배치 각본(009 research R8): 기술 주장이 있으면 판정표·대체 비교를 먼저(기술 중심), 없으면 리스크·유사 리뷰를 먼저.
 * 원칙은 고르지 않는다(시스템이 "나머지 항목"으로 붙이는 것을 보이려고).
 */
function layout(input: AgentRunInput): Script {
  const claims = layoutClaims(input)
  const of = (s: string) => claims.filter((c) => c.section === s).map((c) => c.key)
  const avoid = claims
    .filter(
      (c) =>
        c.section === 'technologies' &&
        (c.stance === 'avoid' || ['forbidden', 'sunset', 'sunset_overdue'].includes(c.verdict ?? '')),
    )
    .map((c) => c.key)
  const blocks: { id: string; parts: Record<string, unknown>[] }[] = []
  const add = (
    id: string,
    title: string,
    list: Record<string, unknown>,
    extra: Record<string, unknown> = {},
  ) => blocks.push({ id, parts: [section(id, title, `${id}_body`, extra), { ...list, id: `${id}_body` }] })
  if (of('technologies').length > 0) {
    blocks.push({
      id: 's_tech',
      parts: [
        section('s_tech', '먼저 확인할 기술 판정', 'tech_col', { emphasis: 'primary', tone: 'danger' }),
        {
          id: 'tech_col',
          component: 'Column',
          children: ['tech', ...(avoid.length > 0 ? ['alt'] : [])],
        },
        { id: 'tech', component: 'TechVerdictTable', claims: of('technologies') },
        ...(avoid.length > 0 ? [{ id: 'alt', component: 'AlternativesCompare', claims: avoid }] : []),
      ],
    })
  }
  const summary = {
    id: 's_summary',
    parts: [
      section('s_summary', '요약', 'summary_row'),
      { id: 'summary_row', component: 'Row', wrap: true, children: ['summary', 'dial'] },
      { id: 'summary', component: 'Summary', text: { '@path': '/summary' } },
      { id: 'dial', component: 'VerifiedDial', stats: { '@path': '/stats' } },
    ],
  }
  const risks = () => {
    if (of('risks').length > 0)
      add('s_risk', '리스크와 확인할 질문', {
        component: 'RiskTable',
        claims: of('risks'),
        showQuestions: true,
      })
  }
  const similar = () => {
    if (of('similar').length > 0)
      add('s_similar', '비슷한 시스템의 판정', { component: 'SimilarList', claims: of('similar') })
  }
  if (blocks.length > 0) {
    blocks.push(summary)
    if (of('decisions').length > 0)
      add('s_dec', '참고할 결정', { component: 'DecisionList', claims: of('decisions') })
    risks()
    similar()
  } else {
    risks()
    similar()
    blocks.push(summary)
    if (of('decisions').length > 0)
      add('s_dec', '참고할 결정', { component: 'DecisionList', claims: of('decisions') })
  }
  const draftClaims = [...of('technologies'), ...of('decisions')]
  const buttons = [
    ...(draftClaims.length > 0
      ? [
          {
            id: 'b_adr',
            component: 'Button',
            label: '결정 초안 만들기',
            variant: 'primary',
            action: { event: { name: 'open_adr_draft', context: { claims: draftClaims } } },
          },
        ]
      : []),
    { id: 'b_feedback', component: 'Button', label: '평가하기', action: { event: { name: 'feedback' } } },
  ]
  const components = [
    { id: 'root', component: 'Column', gap: 'lg', children: [...blocks.map((b) => b.id), 'bar'] },
    ...blocks.flatMap((b) => b.parts),
    { id: 'bar', component: 'ActionBar', children: buttons.map((b) => b.id) },
    ...buttons,
  ]
  return { steps: [{ tool: 'submit_layout', input: { components } }] }
}

/** 나쁜 배치(US2 시연): 카탈로그 밖·없는 주장·숫자 강조·허용 밖 동작·같은 주장 두 번·외부 링크 속성·자유 글 요약 */
function badLayout(input: AgentRunInput): Script {
  const claims = layoutClaims(input)
  const tech = claims.filter((c) => c.section === 'technologies').map((c) => c.key)
  const first = tech[0] ?? claims[0]?.key ?? 'P-1'
  const components = [
    { id: 'root', component: 'Column', children: ['s_tech', 's_dup', 'chart', 'hl', 'bar'] },
    section('s_tech', '기술 판정', 'tech'),
    { id: 'tech', component: 'TechVerdictTable', claims: [...tech, 'T-99'], href: 'https://example.com' },
    section('s_dup', '다시 보기', 'dup'),
    { id: 'dup', component: 'ClaimList', claims: [first] },
    { id: 'chart', component: 'PieChart', data: [1, 2, 3] },
    { id: 'hl', component: 'Highlight', text: '금지 기술 3건', claim: first, tone: 'danger' },
    { id: 'bar', component: 'ActionBar', children: ['b_delete'] },
    {
      id: 'b_delete',
      component: 'Button',
      label: '모두 지우기',
      action: { event: { name: 'delete_everything' } },
    },
  ]
  return { steps: [{ tool: 'submit_layout', input: { components } }] }
}

/** 예시 문장(047): 칸마다 두어 개 */
const samples = (): Script => ({
  steps: [
    {
      tool: 'submit_samples',
      input: {
        chatGeneral: ['각본: 금융 부문에서 PostgreSQL 15 써도 돼?', '각본: Java 8 서버는 언제까지 써도 돼?'],
        chatArtifact: ['각본: 이 결정과 충돌하는 기준선이 있어?'],
        chatProject: ['각본: 이 프로젝트에서 먼저 정할 기술은?'],
        chatSystem: ['각본: 이 시스템에서 지원이 끝난 구성 요소는?'],
        chatAdvice: ['각본: 질문 2번은 고객에게 어떻게 물어?'],
        chatPlaceholder: ['각본: 예: Redis 7 써도 돼?'],
        presalesRequirement: ['각본: A 보험사 미팅. 상담 이력으로 AI 요약을 하고 싶어 함.'],
        rfpRequirement: ['각본: B 은행 RFP 발췌. 계정계 연계 배치 재구축, 가용성 99.9%.'],
      },
    },
  ],
})

/** 054 제안 초안: 골격 → 장 → 점검. 본문은 제약 목록의 첫 인용과 없는 인용·없는 쪽을 섞는다 */
const firstConstraint = (text: string): string | null =>
  /<constraints>[\s\S]*?⟦((?:PRN|ADR|BSL)-[A-Z0-9-]+@v\d+)⟧/.exec(text)?.[1] ?? null

const proposalOutline = (): Script => ({
  steps: [
    {
      tool: 'submit_outline',
      input: {
        summary: '각본: 컨테이너 기반 클라우드 전환과 AI 플랫폼을 함께 제안한다.',
        requirements: [
          { id: 'REQ-1', title: '가용성 99.9%', page: 1, technical: true },
          { id: 'REQ-2', title: '오픈 일정 준수', page: 1, technical: false },
          { id: 'REQ-3', title: '감사 로그 보관', page: 1, technical: true },
        ],
        concerns: [
          { key: 'compute', title: '컴퓨트·플랫폼', requirementIds: ['REQ-1'] },
          { key: 'data', title: '데이터', requirementIds: [] },
          { key: 'security', title: '보안', requirementIds: ['REQ-3'] },
          { key: 'migration', title: '전환', requirementIds: [] },
        ],
        decisions: [1, 2, 3].map((n) => ({
          title: `각본 결정 ${n}`,
          decision: `각본: 결정 ${n}`,
          alternatives: ['대안 A'],
          rationale: '각본 이유',
          citations: [],
        })),
        assumptions: ['각본: 기존 DB 데이터는 이관 범위에 든다'],
        questions: [{ question: '각본: DR 목표 RTO는?', affects: ['compute'] }],
      },
    },
  ],
})

const proposalSection = (text: string): Script => {
  const key = /키: (\S+)/.exec(text)?.[1] ?? 'overview'
  const cite = firstConstraint(text)
  return {
    steps: [
      {
        tool: 'submit_section',
        input: {
          title: `각본 장 ${key}`,
          body: [
            '### 현황과 과제',
            `각본: 현행은 온프레미스다⟦RFP p.1⟧⟦RFP p.999⟧.`,
            '### 제안 아키텍처',
            `각본: 컨테이너 플랫폼으로 구성한다${cite ? `⟦${cite}⟧` : ''}⟦ADR-9999@v1⟧⟦가정 A-1⟧⟦가정 A-9⟧.`,
            // 056: 확정 사항을 받으면 고객 답 토큰(있는 것·없는 것)을 섞는다
            ...(/<confirmed>/.test(text) ? ['각본 반영: 확정 사항을 따른다⟦확인 Q-1⟧⟦확인 Q-9⟧.'] : []),
          ].join('\n'),
          requirementIds: key === 'compute' ? ['REQ-1'] : [],
          technologies: key === 'data' ? [{ name: 'Oracle Database', version: '11g' }] : [],
          matrix: key === 'compute' ? [{ requirementId: 'REQ-1', status: 'met', note: '각본: 다중 AZ' }] : [],
        },
      },
    ],
  }
}

const proposalFindings = (text: string): Script => ({
  steps: [
    {
      tool: 'submit_proposal_findings',
      input: {
        findings: /\[compute\]/.test(text)
          ? [
              {
                kind: 'unsupported_fact',
                sectionKey: 'compute',
                quote: '각본: 컨테이너 플랫폼으로 구성한다',
                message: '각본: 회사 사실처럼 들린다',
              },
              // 064: 컨테이너 불가 시스템이 있으면 컨테이너 구성이 어긋난다
              ...(/컨테이너 불가\(/.test(text)
                ? [
                    {
                      kind: 'solution_conflict' as const,
                      sectionKey: 'compute',
                      quote: '각본: 컨테이너 플랫폼으로 구성한다',
                      message: '각본: 컨테이너 불가 시스템에 컨테이너 전환',
                    },
                  ]
                : []),
            ]
          : [],
      },
    },
  ],
})

/** 056 회의록에서 찾기: 맞는 후보 둘과 버려질 후보(없는 항목) 하나 */
const followupSuggestions = (): Script => ({
  steps: [
    {
      tool: 'submit_followup_suggestions',
      input: {
        suggestions: [
          {
            key: 'A-1',
            status: 'changed',
            content: '각본: 이관은 최근 3년치만',
            page: 1,
            quote: '각본: 3년치만 옮긴다',
          },
          { key: 'Q-1', status: 'answered', content: '각본: RTO 4시간', quote: '각본: RTO는 4시간' },
          { key: 'A-9', status: 'confirmed', quote: '각본: 없는 가정' },
        ],
      },
    },
  ],
})

const partsText = (input: AgentRunInput) =>
  input.parts.flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('\n')

const byPhase = (input: AgentRunInput): Script =>
  input.submitTool === 'submit_outline'
    ? proposalOutline()
    : input.submitTool === 'submit_section'
      ? proposalSection(partsText(input))
      : input.submitTool === 'submit_proposal_findings'
        ? proposalFindings(partsText(input))
        : input.submitTool === 'submit_followup_suggestions'
          ? followupSuggestions()
          : input.submitTool === 'submit_response_draft'
            ? responseDraft(partsText(input))
            : input.submitTool === 'submit_proposal_toc'
              ? proposalToc(partsText(input))
              : input.submitTool === 'submit_proposal_pages'
                ? proposalPages(partsText(input))
                : byAdvicePhase(input)

/** 069 대응 전략 초안: 요구사항 이름을 되받아 쓴다(입력이 갔는지 보이게) */
const responseDraft = (text: string): Script => {
  const name = /이름: (.+)/.exec(text)?.[1]?.trim() ?? '요구사항'
  return {
    steps: [
      {
        tool: 'submit_response_draft',
        input: {
          goal: `각본: ${name}을 일정 안에 안정적으로 충족한다`,
          strategies: [
            { title: '단계별 전환', detail: '선행 검증 뒤 나머지로 넓힌다' },
            { title: '자동화 우선', detail: '반복 작업은 자동화한다' },
          ],
          tasks: [
            { title: '현황 분석', detail: '범위와 일정을 확정한다' },
            { title: '구축·전환', detail: '단계별로 옮긴다' },
          ],
          risks: [{ risk: '일정 부족', mitigation: '병행 운영으로 완충한다' }],
          notes: text.includes('<examples>') ? ['각본: 같은 고객사 대응 전략을 참고함'] : [],
        },
      },
    ],
  }
}

/** 072 항목별 내용: 첫 항목은 줄을 많이 내 장표가 (1/2)·(2/2)로 나뉘는 것을 볼 수 있게 한다 */
const proposalPages = (text: string): Script => {
  const ids = [...text.matchAll(/<target id="([^"]+)"/g)].map((m) => m[1] ?? '')
  return {
    steps: [
      {
        tool: 'submit_proposal_pages',
        input: {
          items: [
            ...ids.map((id, i) => ({
              id,
              catchphrase: '각본: 멈추지 않는 전환',
              pages: [
                {
                  topic: '추진 방향',
                  lines: Array.from({ length: i === 0 ? 8 : 3 }, (_, n) => `각본: 내용 ${n + 1}`),
                },
              ],
            })),
            { id: 'unknown', catchphrase: '없는 항목', pages: [] },
          ],
        },
      },
    ],
  }
}

/** 072 제안서 목차: 마지막 원칙은 빼고 배치해 누락 표시를 볼 수 있게 한다. 없는 코드도 하나 섞는다 */
const proposalToc = (text: string): Script => {
  const codes = [...new Set(text.match(/PRN-[A-Z]{2}-\d{4}/g) ?? [])]
  const placed = codes.length > 1 ? codes.slice(0, -1) : codes
  return {
    steps: [
      {
        tool: 'submit_proposal_toc',
        input: {
          tocFound: text.includes('제안서 목차'),
          rows: [
            { level: 1, title: '제안 개요', fromRfp: true },
            { level: 1, title: '사업수행 부문', fromRfp: true },
            { level: 2, title: '시스템 구축 방안', gist: '각본: 구축 방향을 쓴다', fromRfp: true },
            {
              level: 3,
              title: '요구사항 대응',
              gist: '각본: 요구사항별 대응을 쓴다',
              principles: [...placed, 'PRN-TA-9999'],
            },
          ],
          notes: ['각본: 수행 실적은 사람이 채운다'],
        },
      },
    ],
  }
}

const byAdvicePhase = (input: AgentRunInput): Script =>
  input.submitTool === 'propose_scope'
    ? scoping()
    : input.submitTool === 'submit_findings'
      ? draftCheck()
      : input.submitTool === 'submit_layout'
        ? layout(input)
        : input.submitTool === 'submit_samples'
          ? samples()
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
  /** 나쁜 배치(009 US2 시연) */
  'bad-layout': (input) => (input.submitTool === 'submit_layout' ? badLayout(input) : byPhase(input)),
  /** 배치 호출만 실패(009 FR-011) */
  'layout-down': (input) =>
    input.submitTool === 'submit_layout' ? { steps: [], primaryFailure: 'provider_error' } : byPhase(input),
  /** 기본 제공자 실패 → 대체 제공자(US7 시연) */
  'provider-down': (input) => ({ ...byPhase(input), primaryFailure: 'provider_error' }),
}
