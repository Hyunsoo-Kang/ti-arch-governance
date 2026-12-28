'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, Handshake, Sparkles, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { AREAS } from '@/shared/lib/areas'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { divisionOfProjectRef, projectRefOf } from '@/shared/lib/project-ref'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { Alert, inputShellClass } from '@/shared/ui/field'
import { LetterLimit } from '@/shared/ui/motion/letter-limit'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { ProjectSelect } from '@/shared/ui/project-select'
import { SystemCombobox, type SystemRef } from '@/shared/ui/system-combobox'
import type { AdviceStage } from './advice-sections'
import { pickRandom, seeded } from '@/shared/lib/ai-samples/pick'
import { useAiSamples, useSampleSeed } from '@/shared/lib/ai-samples/use-ai-samples'
import { StagePicker } from './stage-picker'
import { type PickedDocument, ProjectDocumentPicker } from '@/shared/ui/project-document-picker'
import { AttachmentPicker, needsConsent, type PickedAttachment } from './attachment-picker'
import { CURRENT_SYSTEMS_MAX, REQUIREMENT_MAX } from './advisor-constants'
import { advisorQueries } from './queries'
import type { DivisionOption } from './types'
import { UsageMeter } from './usage-meter'
import { routes } from '@/shared/lib/routes'
import { useSubmit } from '@/shared/lib/use-submit'

const AUTO = '__auto__'
/** 054 전략 메모 상한(서버 PROPOSAL_LIMITS.strategyNote) */
const STRATEGY_MAX = 2_000

/** 이어갈 사전영업 권고(047). 페이지가 내 완료된 사전영업일 때만 넘긴다 */
export interface PresalesSource {
  id: string
  displayId: string
  divisionCode: Schemas['DivisionCode'] | null
  /** `부문/코드` */
  project: string | null
  systems: SystemRef[]
}

/** 새 권고(007 FR-001, 047): 단계·요구사항·범위(비우면 AI가 제안)·현행 시스템·관심 영역 */
export function RequestForm({
  divisions,
  initialProject = null,
  presales = null,
}: {
  divisions: DivisionOption[]
  /** `부문/코드` — 프로젝트 허브에서 넘어온 미리 고른 프로젝트 */
  initialProject?: string | null
  presales?: PresalesSource | null
}) {
  const t = useTranslations('advisor.new')
  const router = useRouter()
  const startProject = presales ? presales.project : initialProject
  const [stage, setStage] = useState<AdviceStage>('rfp')
  const samples = useAiSamples()
  const seed = useSampleSeed()
  // 047: AI가 매일 만든 요구사항 예시에서 하나(단계마다). 비었으면 고정 예시
  // 제안 초안의 전략 메모에는 요구사항 예시가 맞지 않아 고정 예시를 쓴다
  const sample =
    samples && stage !== 'proposal'
      ? pickRandom(
          stage === 'presales' ? samples.presalesRequirement : samples.rfpRequirement,
          1,
          seeded(seed),
        )[0]
      : undefined
  const [basedOn, setBasedOn] = useState<PresalesSource | null>(presales)
  const [requirement, setRequirement] = useState('')
  const [division, setDivision] = useState<Schemas['DivisionCode'] | typeof AUTO>(
    divisions.find(
      (d) => d.code === (presales ? presales.divisionCode : divisionOfProjectRef(initialProject)),
    )?.code ?? AUTO,
  )
  const [project, setProject] = useState<string | null>(startProject)
  const [systems, setSystems] = useState<SystemRef[]>(presales?.systems ?? [])
  const [areas, setAreas] = useState<(typeof AREAS)[number][]>([])
  const [files, setFiles] = useState<PickedAttachment[]>([])
  const [documents, setDocuments] = useState<PickedDocument[]>([])
  const proposal = stage === 'proposal'
  // RFP는 프로젝트 단위 — 프로젝트를 고르면 그 시스템은 서버가 함께 읽는다(여기서는 보여 주기만)
  const projectList = useQuery({ ...sharedQueries.activeProjects(), enabled: project !== null })
  const projectRow = project ? projectList.data?.items.find((p) => projectRefOf(p) === project) : undefined
  const projectSystems = projectRow?.systems ?? []
  const submission = useSubmit()
  const usage = useQuery(advisorQueries.usage())
  const textMax = proposal ? STRATEGY_MAX : REQUIREMENT_MAX
  const left = textMax - requirement.length
  const readyFiles = files.filter((f) => f.state === 'ready' && f.attachment)
  const documentConsent = !documents.some((d) => d.sendMode === 'original' && !d.confirmedUnmasked)
  const ready = proposal
    ? project !== null && documents.length > 0 && documentConsent && left >= 0
    : (requirement.trim().length > 0 || readyFiles.length > 0) &&
      left >= 0 &&
      !files.some((f) => f.state === 'uploading') &&
      !files.some((f) => needsConsent(f) && !f.confirmed)

  const extraSystems = systems.filter((s) => !projectSystems.some((p) => p.id === s.id))

  async function submit() {
    await submission.run(async () => {
      if (proposal) {
        const made = await unwrap(
          api.POST('/api/v1/advisor/requests', {
            body: {
              kind: 'proposal',
              stage: 'proposal',
              ...(project ? { projectCode: project } : {}),
              projectDocuments: documents,
              ...(requirement.trim() ? { strategyNote: requirement.trim() } : {}),
              ...(basedOn ? { basedOnId: basedOn.id } : {}),
            },
          }),
        )
        router.push(routes.advisor.detail(made.id))
        return
      }
      const created = await unwrap(
        api.POST('/api/v1/advisor/requests', {
          body: {
            kind: 'advice',
            stage,
            ...(extraSystems.length > 0 ? { systemIds: extraSystems.map((s) => s.id) } : {}),
            ...(basedOn && stage === 'rfp' ? { basedOnId: basedOn.id } : {}),
            ...(requirement.trim() ? { requirement: requirement.trim() } : {}),
            ...(division !== AUTO ? { divisionCode: division } : {}),
            ...(project ? { projectCode: project } : {}),
            ...(areas.length > 0 ? { areas } : {}),
            ...(readyFiles.length > 0
              ? {
                  attachments: readyFiles.map((f) => ({
                    id: f.attachment?.id ?? '',
                    sendMode: f.sendMode,
                    confirmedUnmasked: f.confirmed,
                  })),
                }
              : {}),
          },
        }),
      )
      router.push(routes.advisor.detail(created.id))
    })
  }

  const checks = proposal
    ? ([
        { key: 'project', ok: project !== null },
        { key: 'documents', ok: documents.length > 0 },
        { key: 'limit', ok: left >= 0 },
        ...(documents.some((d) => d.sendMode === 'original')
          ? [{ key: 'consent', ok: documentConsent }]
          : []),
      ] as const)
    : ([
        { key: 'content', ok: requirement.trim().length > 0 || readyFiles.length > 0 },
        { key: 'limit', ok: left >= 0 },
        { key: 'uploads', ok: !files.some((f) => f.state === 'uploading') },
        ...(files.some(needsConsent)
          ? [{ key: 'consent', ok: !files.some((f) => needsConsent(f) && !f.confirmed) }]
          : []),
      ] as const)

  return (
    <form
      className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) void submit()
      }}
    >
      <div className="flex flex-col gap-8 rounded-2xl border bg-surface p-6 shadow-card sm:p-8">
        <div className="flex flex-col gap-3">
          <StagePicker value={stage} onChange={setStage} lockPresales={basedOn !== null} />
          {basedOn ? (
            <p className="m-rise inline-flex items-center gap-2 self-start rounded-full bg-st-needs/12 py-1 pr-1 pl-3 text-xs font-bold text-st-needs">
              <Handshake aria-hidden className="size-3.5" />
              {t('basedOn', { id: basedOn.displayId })}
              <button
                type="button"
                aria-label={t('basedOnRemove', { id: basedOn.displayId })}
                onClick={() => setBasedOn(null)}
                className="grid size-6 place-items-center rounded-full transition-colors hover:bg-st-needs/15 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </p>
          ) : null}
        </div>
        <section className="flex flex-col gap-3">
          <StepHeading
            n={1}
            htmlFor="advisor-requirement"
            title={t(`copy.${stage}.requirement`)}
            hint={t(`copy.${stage}.requirementHint`)}
          />
          {/* 공통 입력 상자 모양(테두리·포커스 링)에 글자 수 바닥줄을 함께 품는다 */}
          <div className={cn(inputShellClass, 'h-auto flex-col items-stretch gap-0 px-0')}>
            <textarea
              id="advisor-requirement"
              rows={proposal ? 6 : 12}
              value={requirement}
              maxLength={textMax}
              onChange={(event) => setRequirement(event.target.value)}
              placeholder={sample ? t('samplePlaceholder', { text: sample }) : t(`copy.${stage}.placeholder`)}
              className="block w-full resize-y rounded-t-lg bg-transparent px-4 py-3 text-sm leading-7 focus:outline-none"
            />
            <div className="flex items-center justify-end border-t border-dashed px-3 py-2">
              <LetterLimit
                used={requirement.length}
                max={textMax}
                text={t('left', { n: left.toLocaleString() })}
              />
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          {proposal ? (
            <>
              <StepHeading n={2} title={t('proposalDocs.title')} hint={t('proposalDocs.hint')} />
              <ProjectDocumentPicker
                projectId={projectRow?.id ?? null}
                value={documents}
                onChange={setDocuments}
              />
            </>
          ) : (
            <>
              <StepHeading n={2} title={t('files')} />
              <AttachmentPicker value={files} onChange={setFiles} />
            </>
          )}
        </section>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
        <section className="flex flex-col gap-4 rounded-2xl border bg-surface p-5 shadow-card">
          <StepHeading n={3} title={t('scope')} hint={t('scopeHint')} />
          <SpringDropdown
            label={t('division')}
            placeholder={t('division')}
            value={division}
            options={[
              { value: AUTO, label: t('divisionAuto') },
              ...divisions.map((d) => ({ value: d.code, label: d.name })),
            ]}
            onChange={(value) => {
              setDivision(value)
              setProject(null)
            }}
          />
          {/* 프로젝트부터 골라도 된다 — 고르면 부문이 따라온다 */}
          <ProjectSelect
            {...(division !== AUTO ? { divisions: [division] } : {})}
            value={project}
            onChange={(value) => {
              setProject(value)
              setDocuments([])
              const owner = divisions.find((d) => d.code === divisionOfProjectRef(value))?.code
              if (value && owner) setDivision(owner)
            }}
          />
          {proposal && !project ? (
            <p className="m-rise flex gap-2 rounded-xl bg-st-needs/10 px-3.5 py-3 text-xs leading-relaxed text-st-needs">
              <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {t('projectRequired')}
            </p>
          ) : null}
          {!proposal && division === AUTO && !project ? (
            <p className="m-rise flex gap-2 rounded-xl bg-primary/5 px-3.5 py-3 text-xs leading-relaxed text-brand">
              <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {t('autoHint')}
            </p>
          ) : null}
          {projectSystems.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-bold text-foreground">{t('projectSystems')}</p>
              <p className="text-sm leading-relaxed text-foreground">
                {projectSystems.map((s) => s.name).join(', ')}
              </p>
              <span className="text-xs leading-relaxed text-muted">{t('projectSystemsHint')}</span>
            </div>
          ) : null}
          {proposal ? null : (
            <>
              <div className="flex flex-col gap-1.5">
                <p className="text-sm font-bold text-foreground">
                  {t(projectSystems.length > 0 ? 'extraSystems' : 'systems')}
                </p>
                <SystemCombobox
                  value={systems}
                  onChange={setSystems}
                  divisions={[]}
                  max={CURRENT_SYSTEMS_MAX}
                />
                <span className="text-xs leading-relaxed text-muted">
                  {t('systemsHint', { max: CURRENT_SYSTEMS_MAX })}
                </span>
              </div>
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1 text-sm font-bold text-foreground">{t('areas')}</legend>
                <ul className="flex flex-col">
                  {AREAS.map((a) => {
                    const on = areas.includes(a)
                    const toggle = () => setAreas((list) => (on ? list.filter((x) => x !== a) : [...list, a]))
                    return (
                      <li
                        key={a}
                        className={cn(
                          'flex items-center gap-3 rounded-lg px-2 py-2 transition-colors',
                          on && 'bg-background',
                        )}
                      >
                        <SpringCheckbox
                          label={`${a} ${t(`areaName.${a}`)}`}
                          checked={on}
                          onCheckedChange={toggle}
                        />
                        <span
                          aria-hidden
                          className="pointer-events-none font-mono text-xs font-bold text-brand"
                        >
                          {a}
                        </span>
                        <span
                          aria-hidden
                          className={cn(
                            'pointer-events-none text-sm transition-colors',
                            on ? 'font-bold text-foreground' : 'text-muted',
                          )}
                        >
                          {t(`areaName.${a}`)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                <span className="px-2 text-xs text-muted">{t('areasHint')}</span>
              </fieldset>
            </>
          )}
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border bg-surface p-5 shadow-card">
          <ul aria-label={t('check.title')} className="flex flex-col gap-2">
            {checks.map((c) => (
              <li key={c.key} className="flex items-center gap-2.5 text-xs">
                <span
                  aria-hidden
                  className={cn(
                    'grid size-4 place-items-center rounded-full transition-[background-color,transform] duration-300',
                    c.ok ? 'scale-100 bg-st-accepted text-white' : 'scale-90 border-[1.5px] border-muted/50',
                  )}
                >
                  {c.ok ? <Check className="m-ch-in size-2.5" strokeWidth={4} /> : null}
                </span>
                <span className={c.ok ? 'text-foreground' : 'text-muted'}>{t(`check.${c.key}`)}</span>
              </li>
            ))}
          </ul>
          {usage.data ? <UsageMeter used={usage.data.todayUsed} limit={usage.data.dailyLimit} /> : null}
          {submission.error ? <Alert tone="error">{submission.error}</Alert> : null}
          <LoadingButton
            type="submit"
            state={submission.state}
            successLabel={t('sent')}
            disabled={!ready || submission.state !== 'idle'}
          >
            <Sparkles aria-hidden className="size-4" />
            {t(`submit.${stage}`)}
          </LoadingButton>
        </section>
      </aside>
    </form>
  )
}

/** 01·02·03 번호가 붙은 구역 제목. htmlFor가 있으면 제목이 입력의 이름이 된다 */
function StepHeading({
  n,
  title,
  hint,
  htmlFor,
}: {
  n: number
  title: string
  hint?: string
  htmlFor?: string
}) {
  const Title = htmlFor ? 'label' : 'h2'
  return (
    <div className="flex gap-3">
      <span aria-hidden className="pt-0.5 font-mono text-xs font-black text-brand tabular-nums">
        {String(n).padStart(2, '0')}
      </span>
      <div className="flex flex-col gap-1">
        <Title {...(htmlFor ? { htmlFor } : {})} className="text-sm font-black text-brand">
          {title}
        </Title>
        {hint ? <p className="text-xs leading-relaxed text-muted">{hint}</p> : null}
      </div>
    </div>
  )
}
