import type { Schemas } from '@tig/api-client'
import { ClipboardCheck, Gavel, GitCompare, Printer } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { DiscardAssessmentDialog, ReviseAssessmentButton } from './assessment-actions'

type Detail = Schemas['AssessmentDetailDto']

export async function AssessmentHeroActions({ detail, versionNo }: { detail: Detail; versionNo: number }) {
  const t = await getTranslations('compliance.detail')
  const latest = detail.latestVersionNo ?? detail.versions?.at(-1)?.versionNo
  const p = detail.permissions
  return (
    <div className="flex flex-wrap gap-2">
      {(detail.versions?.length ?? 0) > 1 ? (
        <Button asChild variant="outline" className={heroButtonClass}>
          <Link href={routes.compliance.compare(detail.code)}>
            <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
            {t('compare')}
          </Link>
        </Button>
      ) : null}
      {p?.export ? (
        <Button asChild variant="outline" className={heroButtonClass}>
          <Link href={routes.compliance.print(detail.code, versionNo)}>
            <Printer aria-hidden strokeWidth={1.75} className="size-4" />
            {t('print')}
          </Link>
        </Button>
      ) : null}
      {p?.revise && latest === versionNo ? (
        <ReviseAssessmentButton code={detail.code} className={heroButtonClass} />
      ) : null}
      {p?.discard ? <DiscardAssessmentDialog code={detail.code} className={heroButtonClass} /> : null}
      {p?.selfCheck ? (
        <Button
          asChild
          variant={p.judge ? 'outline' : 'primary'}
          className={cn('rounded-full', p.judge && heroButtonClass)}
        >
          <Link href={routes.compliance.selfCheck(detail.code)}>
            <ClipboardCheck aria-hidden strokeWidth={1.75} className="size-4" />
            {t('openSelfCheck')}
          </Link>
        </Button>
      ) : null}
      {p?.judge ? (
        <Button asChild className="rounded-full">
          <Link href={routes.compliance.judge(detail.code)}>
            <Gavel aria-hidden strokeWidth={1.75} className="size-4" />
            {t('openJudge')}
          </Link>
        </Button>
      ) : null}
    </div>
  )
}
