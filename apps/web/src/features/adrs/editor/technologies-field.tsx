'use client'

import { Check, ShieldAlert, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'
import { TECHNOLOGIES_MAX, type Version } from './draft'

type Ref = { id: string; name: string }

export function TechnologiesField({
  value,
  version,
  categories,
  editable,
  onChange,
}: {
  value: Ref[]
  version: Version
  categories: CategoryOption[]
  editable: boolean
  onChange: (next: Ref[]) => void
}) {
  const t = useTranslations('adrs.editor')
  return (
    <section aria-labelledby="adr-technologies" className="flex flex-col gap-2">
      <h2 id="adr-technologies" className="text-sm font-black text-brand">
        {t('technologies.label')}
      </h2>
      <p className="-mt-1 text-xs text-muted">{t('technologies.hint')}</p>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((tech) => {
            const conflicted = version.conformance.some((c) => c.technology.id === tech.id)
            return (
              <li
                key={tech.id}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs font-bold',
                  conflicted && 'border-st-rejected/50 text-st-rejected',
                )}
              >
                {conflicted ? <ShieldAlert aria-hidden className="size-3.5" /> : null}
                {tech.name}
                {editable ? (
                  <button
                    type="button"
                    aria-label={t('technologies.remove', { name: tech.name })}
                    onClick={() => onChange(value.filter((x) => x.id !== tech.id))}
                    className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                  >
                    <X aria-hidden className="size-3.5" />
                  </button>
                ) : (
                  <span className="w-2" />
                )}
              </li>
            )
          })}
        </ul>
      ) : null}
      {editable && value.length < TECHNOLOGIES_MAX ? (
        <div className="max-w-md">
          <TechnologyCombobox
            key={value.length}
            value={null}
            categories={categories}
            disabled={false}
            label={t('technologies.add')}
            onChange={(pick) =>
              value.some((x) => x.id === pick.id)
                ? undefined
                : onChange([...value, { id: pick.id, name: pick.name }])
            }
          />
        </div>
      ) : null}
      <Conformance version={version} />
    </section>
  )
}

/** 금지·퇴출 기한이 지난 기술이 있으면 예외 사유와 해당 기준선 검토자가 필요하다 */
function Conformance({ version }: { version: Version }) {
  const t = useTranslations('adrs.editor.conformance')
  if (version.technologies.length === 0) return null
  if (version.conformance.length === 0)
    return (
      <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-st-accepted">
        <Check aria-hidden className="size-3.5" />
        {t('ok')}
      </p>
    )
  return (
    <div
      role="status"
      className="mt-2 flex flex-col gap-2 rounded-xl border border-st-rejected/40 bg-st-rejected/5 p-4"
    >
      <p className="inline-flex items-center gap-1.5 text-sm font-bold text-st-rejected">
        <ShieldAlert aria-hidden className="size-4" />
        {t('title')}
      </p>
      <p className="text-xs leading-relaxed text-muted">{t('lead')}</p>
      <ul className="flex flex-col gap-1 text-xs">
        {version.conformance.map((c) => (
          <li key={`${c.citation}-${c.technology.id}`} className="flex flex-wrap items-center gap-x-2">
            <span className="font-bold">{c.technology.name}</span>
            <span className="font-bold text-st-rejected">{t(`level.${c.level}`)}</span>
            <span className="font-mono text-muted">{c.citation}</span>
            <span className="text-muted">· {c.requirement}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
