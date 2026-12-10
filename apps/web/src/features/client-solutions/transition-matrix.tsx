'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { EmptyState } from '@/shared/ui/empty-state'
import { useVerdictCause, type Verdict, VERDICT_TONE, VerdictIcon } from '@/shared/ui/transition-summary'

type SystemRow = Schemas['SystemTransitionDto']
const JDKS = ['8', '11', '17', '21', '25'] as const

/** 064 시스템 × (JDK 8~25 · Boot 3 · Boot 2.x · 컨테이너 · 재발급 · 확인 중). 색과 글자를 함께 쓴다 */
export function TransitionMatrix({ systems }: { systems: SystemRow[] }) {
  const t = useTranslations('clientSolutions')
  if (systems.length === 0)
    return <EmptyState compact className="rounded-xl border border-dashed" title={t('matrix.empty')} />
  return (
    <div className="overflow-x-auto rounded-2xl border bg-surface">
      <table className="w-full min-w-[52rem] border-collapse text-xs">
        <caption className="sr-only">{t('matrix.title')}</caption>
        <thead>
          <tr className="border-b bg-surface-2/60 text-left text-[11px] text-muted">
            <th scope="col" className="px-3 py-2 font-bold">
              {t('matrix.system')}
            </th>
            {JDKS.map((v) => (
              <th key={v} scope="col" className="px-2 py-2 text-center font-bold">
                {t('matrix.jdk', { version: v })}
              </th>
            ))}
            <th scope="col" className="px-2 py-2 text-center font-bold">
              {t('matrix.boot3')}
            </th>
            <th scope="col" className="px-2 py-2 text-center font-bold">
              {t('matrix.boot2')}
            </th>
            <th scope="col" className="px-2 py-2 text-center font-bold">
              {t('matrix.container')}
            </th>
            <th scope="col" className="px-2 py-2 font-bold">
              {t('matrix.reissue')}
            </th>
            <th scope="col" className="px-2 py-2 text-right font-bold">
              {t('matrix.unknown')}
            </th>
          </tr>
        </thead>
        <tbody>
          {systems.map((s) => {
            const tr = s.transition
            return (
              <tr key={s.id} className="border-b last:border-b-0">
                <th scope="row" className="px-3 py-2 text-left text-sm font-bold">
                  {s.name}
                </th>
                {tr ? (
                  <>
                    {JDKS.map((v) => {
                      const cell = tr.jdk.find((j) => j.version === v)
                      return <VerdictCell key={v} verdict={cell ?? null} />
                    })}
                    <VerdictCell verdict={tr.boot3} />
                    <VerdictCell verdict={tr.boot2} />
                    <VerdictCell verdict={tr.container} />
                    <td className="px-2 py-2">
                      {tr.reissue.length + tr.reissuePresumed.length > 0 ? (
                        <span
                          title={[...tr.reissue, ...tr.reissuePresumed].join(', ')}
                          className="font-bold text-st-needs"
                        >
                          {t('matrix.reissueCount', { n: tr.reissue.length })}
                          {tr.reissuePresumed.length > 0
                            ? ` · ${t('matrix.presumed', { n: tr.reissuePresumed.length })}`
                            : ''}
                        </span>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">
                      {tr.unknownCount > 0 ? tr.unknownCount : <span className="text-muted">0</span>}
                    </td>
                  </>
                ) : (
                  <td colSpan={JDKS.length + 5} className="px-2 py-2 text-muted">
                    {t('matrix.none')}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function VerdictCell({ verdict }: { verdict: Verdict | null }) {
  const t = useTranslations('clientSolutions')
  const cause = useVerdictCause()
  if (!verdict) return <td />
  const why = cause(verdict)
  return (
    <td className="px-1.5 py-1.5 text-center">
      <span
        title={why || undefined}
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold',
          VERDICT_TONE[verdict.verdict],
        )}
      >
        <VerdictIcon verdict={verdict.verdict} className="size-3" />
        {t(`verdict.${verdict.verdict as 'ok'}`)}
        {why ? <span className="sr-only"> ({why})</span> : null}
      </span>
    </td>
  )
}
