'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { sharedKeys } from '@/shared/lib/query/shared-queries'
import { Button } from '@/shared/ui/button'
import { CatalogDialog } from '@/shared/ui/catalog-dialog'
import { Alert, Textarea } from '@/shared/ui/field'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'
import { solutionKeys, solutionQueries } from './queries'

type Solution = Schemas['ClientSolutionDto']
type Draft = Schemas['SaveClientSolutionDto']
type Answer = Draft['jdk8']
type AnswerKey =
  | 'jdk8'
  | 'jdk11'
  | 'jdk17'
  | 'jdk21'
  | 'jdk25'
  | 'javax'
  | 'jakarta'
  | 'integrationChange'
  | 'ipBound'
  | 'macBound'
  | 'hostBound'
  | 'reissueOnServerChange'
  | 'containerSupport'
type TextKey =
  | 'productVersion'
  | 'vendor'
  | 'recommendedVersion'
  | 'integrationNote'
  | 'licenseBasis'
  | 'scaleOutBasis'
  | 'note'
  | 'source'

const ANSWERS: readonly Answer[] = ['yes', 'no', 'checking']
const JDK_KEYS = ['jdk8', 'jdk11', 'jdk17', 'jdk21', 'jdk25', 'javax', 'jakarta'] as const
const LICENSE_KEYS = [
  'ipBound',
  'macBound',
  'hostBound',
  'reissueOnServerChange',
  'containerSupport',
] as const
const MAX: Record<TextKey, number> = {
  productVersion: 60,
  vendor: 80,
  recommendedVersion: 100,
  integrationNote: 300,
  licenseBasis: 200,
  scaleOutBasis: 200,
  note: 500,
  source: 200,
}

const blank = (): Draft => ({
  technologyId: '',
  activex: false,
  priority: null,
  jdk8: 'checking',
  jdk11: 'checking',
  jdk17: 'checking',
  jdk21: 'checking',
  jdk25: 'checking',
  javax: 'checking',
  jakarta: 'checking',
  integrationChange: 'checking',
  ipBound: 'checking',
  macBound: 'checking',
  hostBound: 'checking',
  reissueOnServerChange: 'checking',
  containerSupport: 'checking',
  systemIds: [],
})

const draftOf = (s: Solution): Draft => ({
  technologyId: s.technology.id,
  productVersion: s.productVersion,
  vendor: s.vendor,
  priority: s.priority,
  activex: s.activex,
  jdk8: s.jdk8,
  jdk11: s.jdk11,
  jdk17: s.jdk17,
  jdk21: s.jdk21,
  jdk25: s.jdk25,
  javax: s.javax,
  jakarta: s.jakarta,
  recommendedVersion: s.recommendedVersion,
  integrationChange: s.integrationChange,
  integrationNote: s.integrationNote,
  licenseBasis: s.licenseBasis,
  ipBound: s.ipBound,
  macBound: s.macBound,
  hostBound: s.hostBound,
  reissueOnServerChange: s.reissueOnServerChange,
  containerSupport: s.containerSupport,
  scaleOutBasis: s.scaleOutBasis,
  note: s.note,
  source: s.source,
  systemIds: s.systems.map((x) => x.id),
})

/**
 * 064 솔루션 한 행 만들기·고치기·사용 중지. 판정 칸은 예·아니오·확인 중 세그먼트.
 * solution이 없으면 새로 만든다. canEdit이 아니면 읽기만 한다
 */
export function SolutionEditor({
  clientId,
  solution,
  systems,
  categories,
  canEdit,
  trigger,
}: {
  clientId: string
  solution: Solution | null
  systems: { id: string; name: string }[]
  categories: CategoryOption[]
  canEdit: boolean
  trigger: ReactNode
}) {
  const t = useTranslations('clientSolutions')
  const problem = useProblemMessage()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(() => (solution ? draftOf(solution) : blank()))
  const [technology, setTechnology] = useState(solution?.technology ?? null)
  const [error, setError] = useState<string | null>(null)
  const retired = solution !== null && !solution.active
  const editable = canEdit && !retired
  const suggest = useQuery({
    ...solutionQueries.suggest(clientId, draft.technologyId),
    enabled: open && editable && draft.technologyId !== '',
  })
  const suggested = new Set((suggest.data ?? []).map((s) => s.id))

  const reset = () => {
    setDraft(solution ? draftOf(solution) : blank())
    setTechnology(solution?.technology ?? null)
    setError(null)
  }
  const done = async () => {
    setOpen(false)
    await queryClient.invalidateQueries({ queryKey: solutionKeys.all(clientId) })
    await queryClient.invalidateQueries({ queryKey: sharedKeys.systems() })
  }
  const save = useMutation({
    mutationFn: () =>
      solution
        ? unwrap(
            api.PUT('/api/v1/clients/{id}/solutions/{solutionId}', {
              params: { path: { id: clientId, solutionId: solution.id } },
              body: { ...draft, version: solution.version },
            }),
          )
        : unwrap(
            api.POST('/api/v1/clients/{id}/solutions', { params: { path: { id: clientId } }, body: draft }),
          ),
    onSuccess: async () => {
      await done()
      if (!solution) reset()
    },
    onError: (cause) => setError(problem(cause)),
  })
  const toggleActive = useMutation({
    mutationFn: (active: boolean) => {
      if (!solution) throw new Error('no solution')
      const options = {
        params: { path: { id: clientId, solutionId: solution.id } },
        body: { version: solution.version },
      }
      return unwrap(
        active
          ? api.POST('/api/v1/clients/{id}/solutions/{solutionId}/restore', options)
          : api.POST('/api/v1/clients/{id}/solutions/{solutionId}/retire', options),
      )
    },
    onSuccess: done,
    onError: (cause) => setError(problem(cause)),
  })

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const answerOptions = ANSWERS.map((value) => ({ value, label: t(`answer.${value}`) }))
  const answer = (key: AnswerKey) => (
    <div key={key} className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm font-bold">{fieldLabel(key)}</span>
      {editable ? (
        <SegmentedControl
          size="sm"
          tone="soft"
          label={fieldLabel(key)}
          value={draft[key]}
          options={answerOptions}
          onChange={(v) => set(key, v)}
        />
      ) : (
        <span className="text-sm">{t(`answer.${draft[key]}`)}</span>
      )}
    </div>
  )
  const text = (key: TextKey, extra?: { placeholder?: string }) => (
    <SpringyInput
      size="sm"
      label={t(`form.${key}`)}
      value={draft[key] ?? ''}
      maxLength={MAX[key]}
      disabled={!editable}
      placeholder={extra?.placeholder}
      onChange={(e) => set(key, e.target.value)}
    />
  )
  function fieldLabel(key: AnswerKey): string {
    if (key.startsWith('jdk')) return `JDK ${key.slice(3)}`
    if (key === 'javax' || key === 'jakarta') return key
    return t(`form.${key as 'ipBound'}`)
  }

  const linked = new Map((solution?.systems ?? []).map((s) => [s.id, s]))
  const otherClient = (solution?.systems ?? []).filter((s) => s.otherClient && draft.systemIds.includes(s.id))
  const title = solution ? (editable ? t('form.editTitle') : t('form.viewTitle')) : t('form.createTitle')

  return (
    <CatalogDialog
      size="xl"
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) reset()
      }}
      trigger={trigger}
      title={title}
      closeLabel={t('form.close')}
      description={retired ? t('form.retiredNotice') : t('form.lead')}
      descriptionClassName="text-sm text-muted"
    >
      <Group title={t('form.solution')}>
        <TechnologyCombobox
          label={t('form.technology')}
          value={technology}
          categories={categories}
          disabled={!editable}
          onChange={(pick) => {
            setTechnology({ id: pick.id, name: pick.name })
            set('technologyId', pick.id)
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {text('productVersion')}
          {text('vendor')}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            size="sm"
            tone="soft"
            label={t('form.priority')}
            value={draft.priority ?? 'none'}
            options={(['none', 'high', 'medium', 'low'] as const).map((value) => ({
              value,
              label: t(`priority.${value}`),
            }))}
            onChange={(v) => editable && set('priority', v === 'none' ? null : v)}
          />
          <label className="inline-flex items-center gap-2 text-sm">
            <SpringCheckbox
              label={t('form.activex')}
              checked={draft.activex}
              disabled={!editable}
              onCheckedChange={(v) => set('activex', v)}
            />
            {t('form.activex')}
          </label>
        </div>
      </Group>

      <Group title={t('form.systems')} hint={t('form.systemsHint')}>
        {systems.length === 0 && linked.size === 0 ? (
          <p className="text-sm text-muted">{t('form.noClientSystems')}</p>
        ) : (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {[...systems, ...[...linked.values()].filter((s) => s.otherClient)].map((s) => {
              const checked = draft.systemIds.includes(s.id)
              return (
                <li key={s.id}>
                  <label className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-surface-2">
                    <SpringCheckbox
                      label={s.name}
                      checked={checked}
                      disabled={!editable}
                      onCheckedChange={(v) =>
                        set(
                          'systemIds',
                          v ? [...draft.systemIds, s.id] : draft.systemIds.filter((id) => id !== s.id),
                        )
                      }
                    />
                    <span className="font-bold">{s.name}</span>
                    {suggested.has(s.id) ? (
                      <span className="rounded-full bg-primary/10 px-1.5 text-[11px] font-bold text-brand">
                        {t('form.suggested')}
                      </span>
                    ) : null}
                  </label>
                </li>
              )
            })}
          </ul>
        )}
        {otherClient.map((s) => (
          <Alert key={s.id} tone="error">
            {t('form.otherClientWarn', { name: s.name })}
          </Alert>
        ))}
      </Group>

      <Group title={t('form.jdk')}>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-x-6">{JDK_KEYS.map(answer)}</div>
      </Group>

      <Group title={t('form.redevelop')}>
        {text('recommendedVersion')}
        {answer('integrationChange')}
        {text('integrationNote')}
      </Group>

      <Group title={t('form.license')}>
        {text('licenseBasis')}
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-x-6">{LICENSE_KEYS.map(answer)}</div>
        {text('scaleOutBasis')}
      </Group>

      <Group title={t('form.etc')}>
        <label className="flex flex-col gap-1 text-sm font-bold">
          {t('form.note')}
          <Textarea
            rows={2}
            uiSize="sm"
            maxLength={MAX.note}
            disabled={!editable}
            value={draft.note ?? ''}
            onChange={(e) => set('note', e.target.value)}
          />
        </label>
        {text('source', { placeholder: t('form.sourcePlaceholder') })}
      </Group>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {canEdit ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {solution ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={solution.active ? 'text-st-rejected' : undefined}
              disabled={toggleActive.isPending}
              onClick={() => toggleActive.mutate(!solution.active)}
            >
              {solution.active ? t('form.retire') : t('form.restore')}
            </Button>
          ) : (
            <span />
          )}
          {editable ? (
            <Button
              type="button"
              disabled={save.isPending || draft.technologyId === ''}
              title={draft.technologyId === '' ? t('form.needTechnology') : undefined}
              onClick={() => save.mutate()}
            >
              {solution ? t('form.save') : t('form.create')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </CatalogDialog>
  )
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 border-t pt-3">
      <legend className="pr-2 text-sm font-black text-brand">{title}</legend>
      {hint ? <p className="-mt-1 text-xs text-muted">{hint}</p> : null}
      {children}
    </fieldset>
  )
}
