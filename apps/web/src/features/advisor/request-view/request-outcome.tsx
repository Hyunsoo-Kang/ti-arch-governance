'use client'

import type { Schemas } from '@tig/api-client'
import { Ban, CircleAlert, Info, ListTree, Plus } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Button } from '@/shared/ui/button'
import { Regenerate } from './regenerate'
import { routes } from '@/shared/lib/routes'

export function Failed({ request }: { request: Schemas['AiRequestDto'] }) {
  const t = useTranslations('advisor.request')
  return (
    <section
      aria-labelledby="failed-title"
      className="m-rise flex flex-col gap-5 rounded-2xl bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-danger/10 text-danger"
        >
          <CircleAlert className="m-bell-ring size-6" />
        </span>
        <div className="min-w-0">
          <h2 id="failed-title" className="text-lg font-black text-brand sm:text-xl">
            {t('failedTitle')}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-foreground">
            {t(`failure.${request.failure ?? 'provider_error'}`)}
          </p>
        </div>
      </div>
      <ul className="flex flex-col gap-2 rounded-xl bg-background p-4 text-sm leading-relaxed text-muted">
        <li className="flex items-start gap-2">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-link" />
          {t('failedLead')}
        </li>
        {request.progress.toolCalls > 0 ? (
          <li className="flex items-start gap-2">
            <ListTree aria-hidden className="mt-0.5 size-4 shrink-0 text-link" />
            {t('failedProgress', { calls: request.progress.toolCalls, examined: request.progress.examined })}
          </li>
        ) : null}
      </ul>
      <div className="flex flex-wrap items-start gap-2">
        {request.actions.includes('regenerate') ? (
          <Regenerate id={request.id} label={t('retry')} primary />
        ) : null}
        <Button asChild variant="ghost" className="rounded-full">
          <Link href={routes.advisor.create()}>
            <Plus aria-hidden className="size-4" />
            {t('newRequest')}
          </Link>
        </Button>
      </div>
    </section>
  )
}

export function Canceled() {
  const t = useTranslations('advisor.request')
  return (
    <section
      aria-labelledby="canceled-title"
      className="m-rise flex flex-col gap-5 rounded-2xl bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-muted"
        >
          <Ban className="size-6" />
        </span>
        <div className="min-w-0">
          <h2 id="canceled-title" className="text-lg font-black text-brand sm:text-xl">
            {t('canceled')}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{t('canceledLead')}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild className="rounded-full">
          <Link href={routes.advisor.create()}>
            <Plus aria-hidden className="size-4" />
            {t('newRequest')}
          </Link>
        </Button>
        <Button asChild variant="ghost" className="rounded-full">
          <Link href={routes.advisor.list()}>{t('backToList')}</Link>
        </Button>
      </div>
    </section>
  )
}
