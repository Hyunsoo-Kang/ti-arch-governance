'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowRight, FileInput } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import { StatusPill } from '../request-list'

type Continuation = Schemas['AiContinuationDto']

/** 사전영업 → RFP 이어가기(047 US3). 부문·프로젝트·현행 시스템을 이어받은 새 요청 화면으로 */
export function ContinueToRfp({ id }: { id: string }) {
  const t = useTranslations('advisor.stage')
  return (
    <Button asChild className="group w-full rounded-full">
      <Link href={routes.advisor.continueFrom(id)}>
        <FileInput aria-hidden className="size-4" />
        {t('continue')}
        <ArrowRight
          aria-hidden
          className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </Button>
  )
}

/** 이 사전영업에서 이어간 요청들 */
export function Continuations({ items }: { items: readonly Continuation[] }) {
  const ts = useTranslations('advisor.request.status')
  if (items.length === 0) return null
  return (
    <ol className="flex flex-col">
      {items.map((c) => (
        <li key={c.id}>
          <Link
            href={routes.advisor.detail(c.id)}
            className="flex items-center gap-2 rounded-lg px-2 py-2 transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <span className="flex min-w-0 flex-col">
              <span className="font-mono text-xs font-bold text-foreground">{c.displayId}</span>
              <time dateTime={c.createdAt} className="text-[11px] text-muted">
                {formatKstDateTime(c.createdAt)}
              </time>
            </span>
            <span className="ml-auto">
              <StatusPill status={c.status} label={ts(c.status)} />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}
