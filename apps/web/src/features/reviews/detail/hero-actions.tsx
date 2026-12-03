import type { Schemas } from '@tig/api-client'
import { GitCompare, Pencil, Printer, Route } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { DiscardReviewDialog, ReviseReviewButton } from '../review-actions'

type Detail = Schemas['ReviewDetailDto']

export async function ReviewHeroActions({ detail, versionNo }: { detail: Detail; versionNo: number }) {
  const t = await getTranslations('reviews.detail')
  const latest = detail.versions?.at(-1)?.versionNo
  const editable = (detail.permissions?.edit ?? false) && latest === versionNo
  return (
    <div className="flex flex-wrap gap-2">
      {(detail.versions?.length ?? 0) > 1 ? (
        <Button asChild variant="outline" className={heroButtonClass}>
          <Link href={routes.reviews.compare(detail.code)}>
            <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
            {t('compare')}
          </Link>
        </Button>
      ) : null}
      <Button asChild variant="outline" className={heroButtonClass}>
        <Link
          href={routes.systems.reviews(detail.system.id, {
            cycle: detail.cycle.id,
            name: detail.system.name,
          })}
        >
          <Route aria-hidden strokeWidth={1.75} className="size-4" />
          {t('gateStatus')}
        </Link>
      </Button>
      {detail.permissions?.export ? (
        <Button asChild variant="outline" className={heroButtonClass}>
          <Link href={routes.reviews.print(detail.code, versionNo)}>
            <Printer aria-hidden strokeWidth={1.75} className="size-4" />
            {t('print')}
          </Link>
        </Button>
      ) : null}
      {detail.permissions?.revise && latest === versionNo ? (
        <ReviseReviewButton code={detail.code} className={heroButtonClass} />
      ) : null}
      {detail.permissions?.discard ? (
        <DiscardReviewDialog code={detail.code} className={heroButtonClass} />
      ) : null}
      {editable ? (
        <Button asChild className="rounded-full">
          <Link href={routes.reviews.edit(detail.code)}>
            <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
            {t('edit')}
          </Link>
        </Button>
      ) : null}
    </div>
  )
}
