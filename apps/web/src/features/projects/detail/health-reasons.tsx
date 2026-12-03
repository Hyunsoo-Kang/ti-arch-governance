import type { Schemas } from '@tig/api-client'
import { CircleCheck } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { REASON_REFS_SHOWN } from '../project-limits'
import { useSignalText } from '../project-parts'
import { signalRefHref } from '../project-routes'
import { HEALTH_META } from '../project-tones'
import { REF_CHIP } from './detail-styles'

export function HealthReasons({ health }: { health: Schemas['ProjectHealthDto'] }) {
  const t = useTranslations('projects.detail')
  const text = useSignalText()
  const { level, signals } = health
  const meta = HEALTH_META[level]
  if (signals.length === 0)
    return (
      <p className={cn('flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm', meta.tint)}>
        <CircleCheck aria-hidden className={cn('size-4 shrink-0', meta.text)} />
        {t('noReasons')}
      </p>
    )
  return (
    <section
      aria-labelledby="reasons-title"
      className={cn('flex flex-col gap-2 rounded-2xl px-4 py-3.5 sm:px-5', meta.tint)}
    >
      <h2 id="reasons-title" className={cn('flex items-center gap-2 text-sm font-black', meta.text)}>
        <meta.icon aria-hidden className="size-4" />
        {t('reasons', { n: signals.length })}
      </h2>
      <ul className="flex flex-col gap-1.5">
        {signals.map((s) => (
          <li key={s.key} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span
              aria-hidden
              className={cn('size-1.5 shrink-0 translate-y-[-2px] rounded-full', HEALTH_META[s.level].dot)}
            />
            <span className="font-bold">{text(s)}</span>
            <span className="sr-only">{s.level === 'risk' ? t('riskSignal') : t('watchSignal')}</span>
            <span className="flex flex-wrap gap-1">
              {s.refs.slice(0, REASON_REFS_SHOWN).map((ref) => {
                const href = signalRefHref(s, ref)
                return href ? (
                  <Link key={ref} href={href} className={cn(REF_CHIP, 'hover:text-primary')}>
                    {ref}
                  </Link>
                ) : (
                  <span key={ref} className={REF_CHIP}>
                    {ref}
                  </span>
                )
              })}
              {s.refs.length > REASON_REFS_SHOWN ? (
                <span className="text-xs text-muted">+{s.refs.length - REASON_REFS_SHOWN}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
