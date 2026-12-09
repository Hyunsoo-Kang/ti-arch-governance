import { Inject, Injectable, Logger } from '@nestjs/common'
import type { DivisionCode, Subject } from '../../../../shared/authz/index.js'
import { BaselineConformance } from '../../../baselines/index.js'
import { TechnologyService } from '../../../taxonomy/index.js'
import {
  baselineFindings,
  numberFindings,
  replaceSectionFindings,
  type SectionTechJudgment,
  uncoveredFindings,
} from '../../domain/proposal-check.js'
import {
  buildMatrix,
  dropTokens,
  findingsSubmission,
  mergeRequirements,
  OVERVIEW_KEY,
  outlineSubmission,
  PROPOSAL_LIMITS,
  PROPOSAL_SCHEMA,
  type ProposalToken,
  type SectionCitation,
  sectionSubmission,
  type StoredFinding,
  type StoredOutline,
  tokensOf,
} from '../../domain/proposal.js'
import { DivisionDirectory } from '../../infrastructure/division-directory.js'
import { ProposalStore, type SectionRecord } from '../../infrastructure/proposal.store.js'
import { RequestStore } from '../../infrastructure/request.store.js'
import { AdvisorTools } from '../advisor-tools.js'
import { ArtifactDigests, cachedDigests } from '../artifact-digest.js'
import { CitationVerifier } from '../citation-verifier.js'
import { CurrentStateReader } from '../current-state.js'
import { ADVISOR_MODEL, type AdvisorModel, type AgentPart, type AgentTool, modelChoices } from '../ports.js'
import {
  type ConstraintSet,
  constraintSeen,
  ProposalConstraints,
  renderConstraints,
} from '../proposal-constraints.js'
import { ProposalDocuments } from '../proposal-documents.js'
import {
  PROPOSAL_CHECK_INSTRUCTIONS,
  PROPOSAL_OUTLINE_INSTRUCTIONS,
  PROPOSAL_OVERVIEW_INSTRUCTIONS,
  PROPOSAL_SECTION_INSTRUCTIONS,
  PROPOSAL_SUBMIT,
} from '../proposal-prompts.js'
import { judgeTechnologies } from '../tech-verdict.js'
import { submitTool, type ToolContext } from '../tools/tool-kit.js'
import { presalesPart } from './agent-input.js'
import { readSubmission } from './read-submission.js'
import { RequestProgress } from './request-progress.js'
import { projectKeyOf, type RunContext, runMeta } from './run-context.js'

/** 054 실행 한도. Vercel 백그라운드 최대 300초(ADR-0023) 안에 끝나도록 전체 예산을 둔다 */
export const PROPOSAL_RUN = {
  budgetMs: 270_000,
  outlineMs: 100_000,
  sectionMs: 120_000,
  /** 장을 시작하려면 이만큼은 남아 있어야 한다 */
  sectionMinMs: 45_000,
  checkMs: 40_000,
  concurrency: 6,
  outlineToolCalls: 10,
  sectionToolCalls: 6,
} as const

const block = (tag: string, body: string) => `<${tag}>\n${body}\n</${tag}>`
const text = (value: string): AgentPart => ({ type: 'text', text: value })

interface Prepared {
  actor: Subject
  divisionCode: string
  clientId: string | null
  constraints: ConstraintSet
  constraintText: string
  constraintRefs: Set<string>
  documents: AgentPart[]
  pageCount: number
  context: AgentPart[]
  toolContext: ToolContext
}

/**
 * 054 제안 초안 실행: 골격 → 장(병렬) → 점검. 장은 끝나는 대로 저장하고, 시간 안에 못 쓴 장은 실패로 남겨
 * 사람이 "다시 쓰기"로 채운다. 해법 서술은 인용 없이, 회사 사실은 인용으로(명세 4).
 */
@Injectable()
export class ProposalStep {
  private readonly logger = new Logger('proposal')

  constructor(
    @Inject(RequestStore) private readonly requests: RequestStore,
    @Inject(ProposalStore) private readonly store: ProposalStore,
    @Inject(RequestProgress) private readonly progress: RequestProgress,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AdvisorTools) private readonly tools: AdvisorTools,
    @Inject(ProposalConstraints) private readonly constraints: ProposalConstraints,
    @Inject(ProposalDocuments) private readonly documents: ProposalDocuments,
    @Inject(CitationVerifier) private readonly citations: CitationVerifier,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(CurrentStateReader) private readonly current: CurrentStateReader,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
  ) {}

  async run(run: RunContext): Promise<void> {
    const { request } = run
    if (!(await this.progress.startResearch(request.id))) return
    const deadline = run.started + PROPOSAL_RUN.budgetMs
    const prepared = await this.prepare(run, run.actor)
    const { outline, meta } = await this.outline(run, prepared, deadline)
    await this.store.saveOutline(request.id, outline)

    const plan = [
      { key: OVERVIEW_KEY, title: '제안 아키텍처 개요', requirementIds: [] as string[] },
      ...outline.concerns,
    ]
    const opened = []
    for (const [position, s] of plan.entries())
      opened.push({
        ...s,
        position,
        ...(await this.store.openSection({
          requestId: request.id,
          key: s.key,
          position,
          title: s.title,
          createdBy: request.requesterId,
        })),
      })
    await pool(opened, PROPOSAL_RUN.concurrency, (s) =>
      this.writeSection(run, prepared, outline, { ...s, instruction: null, previous: null }, deadline),
    )

    if (!(await this.requests.move(request.id, 'verifying', meta))) return
    await this.check(run, prepared, outline, deadline)
    const sections = await this.store.latestSections(request.id)
    await this.progress.complete(request, run.started, {
      ...meta,
      proposal: {
        sections: sections.length,
        failed: sections.filter((s) => s.status === 'failed').map((s) => s.key),
        constraints: prepared.constraints.items.length,
        constraintsDropped: prepared.constraints.dropped,
      },
    })
  }

  /** 장 하나 다시 쓰기(명세 6): 새 판을 쓰고 그 장만 다시 점검한다 */
  async rewrite(
    run: RunContext,
    rewriter: Subject,
    section: { id: string; key: string; instruction: string | null },
  ): Promise<void> {
    const { request } = run
    const deadline = Date.now() + PROPOSAL_RUN.budgetMs
    try {
      const proposal = await this.store.get(request.id)
      if (!proposal?.outline) throw new Error('골격 없음')
      const outline = proposal.outline
      const prepared = await this.prepare(run, rewriter)
      const previous = (await this.store.readySections(request.id)).find((s) => s.key === section.key) ?? null
      const concern = outline.concerns.find((c) => c.key === section.key)
      const latest = (await this.store.latestSections(request.id)).find((s) => s.key === section.key)
      await this.writeSection(
        run,
        prepared,
        outline,
        {
          id: section.id,
          key: section.key,
          position: latest?.position ?? 0,
          title: previous?.title ?? concern?.title ?? '제안 아키텍처 개요',
          requirementIds: concern?.requirementIds ?? [],
          instruction: section.instruction,
          previous,
        },
        deadline,
      )
      await this.recheck(run, prepared, outline, section.key, proposal.findings, deadline)
    } catch (error) {
      await this.store.failSection(section.id, error instanceof Error ? error.message : String(error))
    }
  }

  private async prepare(run: RunContext, actor: Subject): Promise<Prepared> {
    const { request } = run
    if (!request.project || !request.projectId) throw new Error('제안 초안에는 프로젝트가 필요하다')
    const projectKey = projectKeyOf(request) ?? ''
    const divisionCode = request.project.division.code
    const clientId = await this.divisions.projectClientId(request.projectId)
    const constraints = await this.constraints.collect(actor, {
      divisionCode,
      projectId: request.projectId,
      projectKey,
    })
    const docs = await this.documents.parts(request.id)
    const current = await this.current.read(
      actor,
      request.systems.map((s) => s.id),
      request.projectId,
    )
    const proposal = await this.store.get(request.id)
    const presales = request.basedOn?.advice ?? null
    const context: AgentPart[] = [
      text(
        block(
          'project',
          [`프로젝트: ${projectKey} ${request.project.name}`, `부문: ${divisionCode}`].join('\n'),
        ),
      ),
      ...(proposal?.strategyNote ? [text(block('strategy', proposal.strategyNote))] : []),
      ...(current.part ? [current.part] : []),
      ...(presales ? [presalesPart(presales)] : []),
    ]
    return {
      actor,
      divisionCode,
      clientId,
      constraints,
      constraintText: renderConstraints(constraints.items).text,
      constraintRefs: constraintSeen(constraints),
      documents: docs.parts,
      pageCount: docs.pageCount,
      context,
      toolContext: {
        actor,
        phase: 'proposal',
        target: {
          divisionCode,
          projectId: projectKey,
          projectKey,
          projectSystemIds: await this.divisions.projectSystemIds(request.projectId),
          clientId,
        },
        gate: run.gate,
      },
    }
  }

  private researchTools(run: RunContext, prepared: Prepared): AgentTool[] {
    return this.tools.research(prepared.toolContext, this.progress.recorder(run.request.id, 'proposal'))
  }

  private async outline(
    run: RunContext,
    prepared: Prepared,
    deadline: number,
  ): Promise<{ outline: StoredOutline; meta: ReturnType<typeof runMeta> }> {
    const { request, settings } = run
    const result = await this.model.run({
      instructions: PROPOSAL_OUTLINE_INSTRUCTIONS,
      parts: [...prepared.context, text(prepared.constraintText), ...prepared.documents],
      tools: [
        ...this.researchTools(run, prepared),
        submitTool(PROPOSAL_SUBMIT.outline, '제안 골격을 낸다(한 번)', outlineSubmission) as AgentTool,
      ],
      submitTool: PROPOSAL_SUBMIT.outline,
      maxToolCalls: PROPOSAL_RUN.outlineToolCalls,
      timeoutMs: Math.min(PROPOSAL_RUN.outlineMs, deadline - Date.now()),
      ...modelChoices(settings, this.model),
    })
    const submitted = readSubmission(outlineSubmission, result.submitted, {
      logger: this.logger,
      requestId: request.id,
      what: '제안 골격',
      fallbackUsed: result.fallbackUsed,
    })
    const seen = await this.seen(request.id, prepared)
    const load = cachedDigests(this.digests, prepared.actor)
    const decisions = []
    for (const [i, d] of submitted.decisions.entries()) {
      const judged = []
      for (const ref of d.citations) judged.push(await this.citations.judge(ref, { seen }, load))
      decisions.push({
        key: `D-${i + 1}`,
        title: d.title,
        decision: d.decision,
        alternatives: d.alternatives,
        rationale: d.rationale,
        citations: judged.filter((c) => c.verdict !== 'removed'),
      })
    }
    const outline: StoredOutline = {
      schema: PROPOSAL_SCHEMA,
      summary: submitted.summary,
      requirements: mergeRequirements(
        submitted.requirements.map((r) => ({
          id: r.id,
          title: r.title,
          page: r.page ?? null,
          technical: r.technical,
        })),
        prepared.constraints.clientPrincipleNames,
      ),
      concerns: dedupeConcerns(submitted.concerns),
      decisions,
      assumptions: submitted.assumptions.map((statement, i) => ({ key: `A-${i + 1}`, statement })),
      questions: submitted.questions.map((q, i) => ({
        key: `Q-${i + 1}`,
        question: q.question,
        affects: q.affects,
      })),
    }
    return { outline, meta: runMeta(result) }
  }

  private async writeSection(
    run: RunContext,
    prepared: Prepared,
    outline: StoredOutline,
    section: {
      id: string
      key: string
      position: number
      title: string
      requirementIds: string[]
      instruction: string | null
      previous: SectionRecord | null
    },
    deadline: number,
  ): Promise<void> {
    const { request, settings } = run
    const remaining = deadline - Date.now()
    if (remaining < PROPOSAL_RUN.sectionMinMs) {
      await this.store.failSection(section.id, '시간 안에 쓰지 못했다. 다시 쓰기로 채운다')
      return
    }
    try {
      const overview = section.key === OVERVIEW_KEY
      const requirements = outline.requirements.filter((r) => section.requirementIds.includes(r.id))
      const brief = [
        `키: ${section.key}`,
        `제목: ${section.title}`,
        ...(requirements.length > 0
          ? [
              '맡은 요구사항:',
              ...requirements.map((r) => `- ${r.id} ${r.title}${r.page ? ` (RFP p.${r.page})` : ''}`),
            ]
          : []),
        ...(section.previous ? ['', '이전 판 본문:', section.previous.body] : []),
        ...(section.instruction ? ['', `고쳐 쓸 방향(요청자): ${section.instruction}`] : []),
      ].join('\n')
      const result = await this.model.run({
        instructions: overview ? PROPOSAL_OVERVIEW_INSTRUCTIONS : PROPOSAL_SECTION_INSTRUCTIONS,
        parts: [
          ...prepared.context,
          text(block('outline', outlineText(outline))),
          text(block('section', brief)),
          text(prepared.constraintText),
          ...prepared.documents,
        ],
        tools: [
          ...this.researchTools(run, prepared),
          submitTool(PROPOSAL_SUBMIT.section, '이 장의 본문을 낸다(한 번)', sectionSubmission) as AgentTool,
        ],
        submitTool: PROPOSAL_SUBMIT.section,
        maxToolCalls: PROPOSAL_RUN.sectionToolCalls,
        timeoutMs: Math.min(PROPOSAL_RUN.sectionMs, remaining),
        ...modelChoices(settings, this.model),
      })
      const submitted = readSubmission(sectionSubmission, result.submitted, {
        logger: this.logger,
        requestId: request.id,
        what: `제안 장 ${section.key}`,
        fallbackUsed: result.fallbackUsed,
      })
      const verified = await this.verifyBody(request.id, prepared, outline, submitted.body)
      await this.store.finishSection(section.id, {
        title: submitted.title.slice(0, 120),
        body: verified.body.slice(0, PROPOSAL_LIMITS.sectionBodyHard),
        requirementIds: submitted.requirementIds,
        technologies: submitted.technologies,
        matrix: submitted.matrix,
        citations: verified.citations,
      })
    } catch (error) {
      this.logger.warn(
        `${request.id} 장 ${section.key} 실패: ${error instanceof Error ? error.message : String(error)}`,
      )
      await this.store.failSection(section.id, '쓰지 못했다. 다시 쓰기로 채운다')
    }
  }

  /** 본문 토큰 검증: 없는 인용·없는 쪽·없는 가정은 토큰만 지운다(문장은 남는다) */
  private async verifyBody(
    requestId: string,
    prepared: Prepared,
    outline: StoredOutline,
    body: string,
  ): Promise<{ body: string; citations: SectionCitation[] }> {
    const seen = await this.seen(requestId, prepared)
    const load = cachedDigests(this.digests, prepared.actor)
    const assumptions = new Set(outline.assumptions.map((a) => a.key))
    const judged = new Map<string, SectionCitation>()
    for (const token of tokensOf(body)) {
      if (token.kind !== 'citation' || judged.has(token.ref)) continue
      const verdict = await this.citations.judge(token.ref, { seen }, load)
      judged.set(token.ref, {
        ...verdict,
        ...(verdict.verdict !== 'removed' && !prepared.constraintRefs.has(token.ref.split(' ')[0] ?? '')
          ? { reference: true }
          : {}),
      })
    }
    const keep = (token: ProposalToken) =>
      token.kind === 'citation'
        ? judged.get(token.ref)?.verdict !== 'removed'
        : token.kind === 'rfp'
          ? token.page >= 1 && token.page <= prepared.pageCount
          : assumptions.has(token.key)
    return { body: dropTokens(body, keep), citations: [...judged.values()] }
  }

  private async seen(requestId: string, prepared: Prepared): Promise<Set<string>> {
    const seen = await this.requests.seen(requestId)
    for (const ref of prepared.constraintRefs) seen.add(ref)
    return seen
  }

  /** 전체 점검: 추적표·미대응·기준선은 시스템이, 원칙·ADR·근거 없는 사실은 모델이 */
  private async check(
    run: RunContext,
    prepared: Prepared,
    outline: StoredOutline,
    deadline: number,
  ): Promise<void> {
    const sections = await this.store.readySections(run.request.id)
    const matrix = matrixOf(outline, sections)
    const baseline = await this.baselineFindingsOf(prepared, sections)
    const model = await this.modelFindings(run, prepared, outline, sections, deadline)
    await this.store.saveCheck(
      run.request.id,
      matrix,
      numberFindings([...baseline, ...model, ...uncoveredFindings(matrix)]),
    )
  }

  private async recheck(
    run: RunContext,
    prepared: Prepared,
    outline: StoredOutline,
    key: string,
    previous: StoredFinding[],
    deadline: number,
  ): Promise<void> {
    const sections = await this.store.readySections(run.request.id)
    const matrix = matrixOf(outline, sections)
    const target = sections.filter((s) => s.key === key)
    const fresh = [
      ...(await this.baselineFindingsOf(prepared, target)),
      ...(await this.modelFindings(run, prepared, outline, target, deadline)),
    ]
    await this.store.saveCheck(
      run.request.id,
      matrix,
      replaceSectionFindings(previous, key, fresh, uncoveredFindings(matrix)),
    )
  }

  private async baselineFindingsOf(
    prepared: Prepared,
    sections: readonly SectionRecord[],
  ): Promise<Omit<StoredFinding, 'key'>[]> {
    const queries = sections.flatMap((s) =>
      s.technologies.map((t) => ({ sectionKey: s.key, name: t.name, version: t.version })),
    )
    if (queries.length === 0) return []
    const judged = await judgeTechnologies(
      { technologies: this.technologies, baselines: this.baselines },
      prepared.divisionCode as DivisionCode,
      queries.map((q) => ({ name: q.name, version: q.version })),
      prepared.clientId ? [prepared.clientId] : [],
    )
    const judgments: SectionTechJudgment[] = queries.map((q, i) => {
      const j = judged[i]
      return {
        sectionKey: q.sectionKey,
        name: [j?.tech?.name ?? q.name, j?.version ?? q.version].filter(Boolean).join(' '),
        verdict: j?.verdict ?? 'unknown',
        item: j?.entry?.citation ?? null,
        versionLabel: j?.entry?.versionLabel ?? null,
      }
    })
    const exceptions = new Map<string, string>()
    for (const c of prepared.constraints.items)
      for (const item of c.exceptionItems) exceptions.set(item, c.citation)
    return baselineFindings(judgments, exceptions)
  }

  /** 모델 지적은 보조다: 실패하거나 시간이 없으면 빼고 간다 */
  private async modelFindings(
    run: RunContext,
    prepared: Prepared,
    outline: StoredOutline,
    sections: readonly SectionRecord[],
    deadline: number,
  ): Promise<Omit<StoredFinding, 'key'>[]> {
    const remaining = Math.min(PROPOSAL_RUN.checkMs, deadline - Date.now())
    if (remaining < 10_000 || sections.length === 0) return []
    try {
      const result = await this.model.run({
        instructions: PROPOSAL_CHECK_INSTRUCTIONS,
        parts: [
          text(block('outline', outlineText(outline))),
          text(prepared.constraintText),
          text(block('sections', sections.map((s) => `## [${s.key}] ${s.title}\n${s.body}`).join('\n\n'))),
        ],
        tools: [
          submitTool(PROPOSAL_SUBMIT.findings, '점검 지적을 낸다(한 번)', findingsSubmission) as AgentTool,
        ],
        submitTool: PROPOSAL_SUBMIT.findings,
        maxToolCalls: 1,
        timeoutMs: remaining,
        ...modelChoices(run.settings, this.model),
      })
      const submitted = readSubmission(findingsSubmission, result.submitted, {
        logger: this.logger,
        requestId: run.request.id,
        what: '제안 점검',
        fallbackUsed: result.fallbackUsed,
      })
      const keys = new Set(sections.map((s) => s.key))
      return submitted.findings
        .filter((f) => keys.has(f.sectionKey))
        .map((f) => ({
          kind: f.kind,
          sectionKey: f.sectionKey,
          quote: f.quote,
          message: f.message,
          citation: f.citation ?? null,
        }))
    } catch (error) {
      this.logger.warn(
        `${run.request.id} 제안 점검 생략: ${error instanceof Error ? error.message : String(error)}`,
      )
      return []
    }
  }
}

function matrixOf(outline: StoredOutline, sections: readonly SectionRecord[]) {
  return buildMatrix(
    outline.requirements,
    sections.flatMap((s) => s.matrix.map((r) => ({ ...r, sectionKey: s.key }))),
  )
}

/** 골격을 장 작성자에게 주는 글(모든 장이 같은 결정·가정을 본다) */
export function outlineText(outline: StoredOutline): string {
  return [
    `요약: ${outline.summary}`,
    '',
    '핵심 결정:',
    ...outline.decisions.map(
      (d) =>
        `- ${d.key} ${d.title}: ${d.decision}${d.alternatives.length ? ` (대안: ${d.alternatives.join(', ')})` : ''}${d.citations.length ? ` ${d.citations.map((c) => `⟦${c.ref}⟧`).join('')}` : ''}`,
    ),
    '',
    '장:',
    ...outline.concerns.map((c) => `- ${c.key} ${c.title}: ${c.requirementIds.join(', ')}`),
    '',
    '가정:',
    ...outline.assumptions.map((a) => `- ${a.key} ${a.statement}`),
  ].join('\n')
}

function dedupeConcerns(concerns: StoredOutline['concerns']): StoredOutline['concerns'] {
  const seen = new Set<string>([OVERVIEW_KEY])
  return concerns.filter((c) => !seen.has(c.key) && seen.add(c.key))
}

/** 동시 n개로 돌린다. 하나가 실패해도 나머지는 간다(각 작업이 스스로 실패를 저장한다) */
async function pool<T>(items: readonly T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++] as T
      await task(item)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}
