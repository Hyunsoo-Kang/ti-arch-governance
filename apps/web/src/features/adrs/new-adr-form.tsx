'use client'

import { TITLE_MAX } from '@tig/rules'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useSubmit } from '@/shared/lib/use-submit'
import { ProjectSelect } from '@/shared/ui/project-select'
import { cn } from '@/shared/lib/cn'
import { divisionOfProjectRef, projectRefOf } from '@/shared/lib/project-ref'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { Alert } from '@/shared/ui/field'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import {
  type DivisionOption,
  type Scope,
  type ScopeCode,
  ScopePicker,
  scopeDivisionCodes,
  scopeReady,
} from '@/shared/review/scope-picker'
import { AREAS, type Area } from '@/shared/lib/areas'
import { routes } from '@/shared/lib/routes'

/** 아키텍트는 쓸 수 있는 영역·범위에서, 공통개발·수행팀은 소속 범위에서 제안으로 만든다(ADR-0021) */
export function NewAdrForm({
  writable: architect,
  proposer,
  divisions,
  initialProject = null,
  initialTitle = '',
}: {
  writable: Partial<Record<Area, { common: boolean; divisions: ScopeCode[] }>>
  proposer: { common: boolean; divisions: ScopeCode[] } | null
  divisions: DivisionOption[]
  /** 프로젝트 허브에서 왔을 때 미리 고른 프로젝트(`{부문}/{코드}`) */
  initialProject?: string | null
  /** 048 지식 공백 지도에서 왔을 때 제안 제목 */
  initialTitle?: string
}) {
  const t = useTranslations('adrs.new')
  const writable: Partial<Record<Area, { common: boolean; divisions: ScopeCode[] }>> = proposer
    ? { AA: proposer, TA: proposer, DA: proposer }
    : architect
  const router = useRouter()
  const areas = AREAS.filter((a) => writable[a])
  const presetDivision = divisionOfProjectRef(initialProject) as ScopeCode | null
  const [area, setArea] = useState<Area>(
    areas.find((a) => presetDivision && writable[a]?.divisions.includes(presetDivision)) ?? areas[0] ?? 'TA',
  )
  const allowed = writable[area] ?? { common: false, divisions: [] }
  const preset = presetDivision && allowed.divisions.includes(presetDivision) ? presetDivision : null
  const initialScope = (): Scope =>
    preset
      ? { kind: 'divisions', codes: [preset] }
      : allowed.divisions.length > 0
        ? { kind: 'divisions', codes: [allowed.divisions[0] as ScopeCode] }
        : { kind: 'common' }
  const [scope, setScope] = useState<Scope>(initialScope)
  const [name, setName] = useState(initialTitle)
  const [projectCode, setProjectCode] = useState<string | null>(preset ? (initialProject ?? null) : null)
  const submission = useSubmit()
  const codes = scopeDivisionCodes(scope)

  // 053: 고객사 프로젝트를 고르면 범위를 그 고객사로 채운다(바꿀 수 있다). 쓸 수 없는 부문이면 그대로 둔다
  const projects = useQuery(sharedQueries.activeProjects())
  const clientScopeOf = (ref: string | null, within = allowed): Scope | null => {
    const project = ref ? projects.data?.items.find((p) => projectRefOf(p) === ref) : undefined
    if (!project?.client || !within.divisions.includes(project.division as ScopeCode)) return null
    return { kind: 'clients', ids: [project.client.id], codes: [project.division as ScopeCode] }
  }
  const presetApplied = useRef(false)
  useEffect(() => {
    if (presetApplied.current || !projects.data || !projectCode) return
    presetApplied.current = true
    const next = clientScopeOf(projectCode)
    if (next) setScope(next)
    // 처음 목록이 왔을 때 미리 고른 프로젝트에만 한 번 적용한다
  }, [projects.data])
  function pickProject(ref: string | null) {
    presetApplied.current = true
    setProjectCode(ref)
    const next = clientScopeOf(ref)
    if (next) setScope(next)
  }
  const ready = name.trim().length > 0 && scopeReady(scope)

  async function submit() {
    await submission.run(async () => {
      const { code } = await unwrap(
        api.POST('/api/v1/adrs', {
          body: {
            area,
            title: name.trim(),
            scope,
            ...(projectCode && codes.includes(divisionOfProjectRef(projectCode) as ScopeCode)
              ? { projectCode }
              : {}),
          },
        }),
      )
      router.push(routes.adrs.edit(code))
    })
  }

  return (
    <form
      className="flex w-full flex-col gap-6 rounded-2xl border bg-surface p-6 shadow-card"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) void submit()
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-black text-brand">{t('area')}</legend>
        <p className="text-xs text-muted">{t('areaHint')}</p>
        <div role="radiogroup" aria-label={t('area')} className="flex gap-2">
          {areas.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={area === a}
              onClick={() => {
                setArea(a)
                const next = writable[a]
                setScope(
                  clientScopeOf(projectCode, next ?? { common: false, divisions: [] }) ??
                    (next && next.divisions.length > 0
                      ? { kind: 'divisions', codes: [next.divisions[0] as ScopeCode] }
                      : { kind: 'common' }),
                )
              }}
              className={cn(
                'h-9 rounded-full border px-5 text-sm font-black transition-colors',
                area === a ? 'border-primary bg-primary text-white' : 'bg-background hover:bg-surface-2',
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      <ScopePicker
        area="adrs"
        value={scope}
        onChange={setScope}
        divisions={divisions}
        writable={allowed}
        onlyWritable
      />

      {codes.length > 0 ? (
        <ProjectSelect divisions={codes} value={projectCode} onChange={pickProject} />
      ) : null}

      <SpringyInput
        label={t('titleField')}
        value={name}
        maxLength={TITLE_MAX}
        onChange={(event) => setName(event.target.value)}
      />
      <p className="-mt-3 text-xs text-muted">{t('titleHint')}</p>
      {proposer ? (
        <p
          role="note"
          className="rounded-xl border border-st-waiver/40 bg-st-waiver/6 p-3 text-xs leading-relaxed text-st-waiver"
        >
          {t('proposalNote')}
        </p>
      ) : null}

      {submission.error ? <Alert tone="error">{submission.error}</Alert> : null}
      <LoadingButton type="submit" state={submission.state} successLabel={t('created')} disabled={!ready}>
        {t('submit')}
      </LoadingButton>
    </form>
  )
}
