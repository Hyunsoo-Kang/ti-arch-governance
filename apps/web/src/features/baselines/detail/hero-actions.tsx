import type { ReactNode } from 'react'
import type { Schemas } from '@tig/api-client'
import { GitCompare, Pencil, Printer } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { routes } from '@/shared/lib/routes'
import { ReviseButton } from '@/shared/review/lifecycle-actions'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { Button, heroButtonClass } from '@/shared/ui/button'

export function BaselineHeroActions({
  code,
  version,
  versionCount,
  isCurrent,
  divisionNames,
  extra,
}: {
  code: string
  version: Schemas['BaselineVersionDto']
  versionCount: number
  isCurrent: boolean
  divisionNames: Record<string, string>
  /** 맨 앞에 붙는 동작(053 이 내용으로 새 초안) */
  extra?: ReactNode
}) {
  const t = useTranslations('baselines.detail')
  const can = version.permissions
  return (
    <div className="flex flex-wrap gap-2">
      {extra}
      {versionCount > 1 ? (
        <Button asChild variant="outline" className={heroButtonClass}>
          <Link href={routes.baselines.compare(code)}>
            <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
            {t('compare')}
          </Link>
        </Button>
      ) : null}
      {can.export && isCurrent ? (
        <Button asChild variant="outline" className={heroButtonClass}>
          <Link href={routes.baselines.print(code)}>
            <Printer aria-hidden strokeWidth={1.75} className="size-4" />
            {t('print')}
          </Link>
        </Button>
      ) : null}
      {can.revise ? (
        <ReviseButton area="baselines" code={code} className={`h-10 ${heroButtonClass}`} />
      ) : null}
      {can.edit ? (
        <Button asChild className="rounded-full">
          <Link href={routes.baselines.edit(code, version.versionNo)}>
            <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
            {t('edit')}
          </Link>
        </Button>
      ) : null}
      {can.requestReview ? (
        <RequestReviewButton
          area="baselines"
          version={version}
          divisionNames={divisionNames}
          className="h-10 rounded-full"
        />
      ) : null}
    </div>
  )
}
