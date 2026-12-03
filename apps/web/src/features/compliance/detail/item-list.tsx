import type { Schemas } from '@tig/api-client'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { JUDGMENT_TONE, type JudgmentValue } from './detail-badges'
import { ItemCard } from './item-card'

type Item = Schemas['AssessmentItemDto']

export async function Legend() {
  const t = await getTranslations('compliance.detail.judgment')
  const values: JudgmentValue[] = ['compliant', 'noncompliant', 'exception', 'na']
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted" aria-label={t('legend')}>
      {values.map((v) => (
        <li key={v} className="inline-flex items-center gap-1">
          <span aria-hidden className={cn('size-2 rounded-full', JUDGMENT_TONE[v].split(' ')[0])} />
          {t(v)}
        </li>
      ))}
    </ul>
  )
}

export async function ItemList({
  items,
  code,
  versionNo,
}: {
  items: Item[]
  code: string
  versionNo: number
}) {
  const t = await getTranslations('compliance.detail')
  if (items.length === 0) return <p className="text-sm text-muted">{t('none')}</p>
  return (
    <ol className="flex flex-col divide-y rounded-2xl border bg-surface">
      {items.map((item) => (
        <ItemCard key={item.key} item={item} code={code} versionNo={versionNo} />
      ))}
    </ol>
  )
}
