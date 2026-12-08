import type { ReactNode } from 'react'
import type { Schemas } from '@tig/api-client'
import { GitCompare, Network, Pencil, Printer } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { routes } from '@/shared/lib/routes'
import { ReviseButton } from '@/shared/review/lifecycle-actions'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { SupersedeButton, TakeoverButton } from '../adr-actions'

export function AdrHeroActions({
  code,
  version,
  versionCount,
  isCurrent,
  divisionNames,
  extra,
}: {
  code: string
  version: Schemas['AdrVersionDto']
  versionCount: number
  isCurrent: boolean
  divisionNames: Record<string, string>
  /** 맨 앞에 붙는 동작(053 이 내용으로 새 초안) */
  extra?: ReactNode
}) {
  const t = useTranslations('adrs.detail')
  const can = version.permissions
  return (
    <div className="flex flex-wrap gap-2">
      {extra}
      <Button asChild variant="outline" className={heroButtonClass}>
        <Link href={routes.adrs.graph(code)}>
          <Network aria-hidden strokeWidth={1.75} className="size-4" />
          {t('graph')}
        </Link>
      </Button>
      {versionCount > 1 ? (
        <Button asChild variant="outline" className={heroButtonClass}>
          <Link href={routes.adrs.compare(code)}>
            <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
            {t('compare')}
          </Link>
        </Button>
      ) : null}
      {can.export && version.approvedAt ? (
        <Button asChild variant="outline" className={heroButtonClass}>
          <Link href={routes.adrs.print(code, version.versionNo)}>
            <Printer aria-hidden strokeWidth={1.75} className="size-4" />
            {t('print')}
          </Link>
        </Button>
      ) : null}
      {can.supersede && isCurrent ? (
        <SupersedeButton code={code} className={`h-10 ${heroButtonClass}`} />
      ) : null}
      {can.revise ? <ReviseButton area="adrs" code={code} className={`h-10 ${heroButtonClass}`} /> : null}
      {can.takeover ? <TakeoverButton code={code} className="h-10 rounded-full" /> : null}
      {can.edit ? (
        <Button asChild className="rounded-full">
          <Link href={routes.adrs.edit(code, version.versionNo)}>
            <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
            {t('edit')}
          </Link>
        </Button>
      ) : null}
      {can.requestReview ? (
        <RequestReviewButton
          area="adrs"
          version={version}
          divisionNames={divisionNames}
          className="h-10 rounded-full"
          exception={version.conformance.map((c) => ({
            citation: c.citation,
            technology: c.technology.name,
            requirement: c.requirement,
            requirementKey: c.requirementKey,
          }))}
        />
      ) : null}
    </div>
  )
}
