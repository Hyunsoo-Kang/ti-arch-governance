'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCheck, CopyPlus, GitCompare, Link2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import { CatalogDialog } from '@/shared/ui/catalog-dialog'
import { Alert } from '@/shared/ui/field'
import type { ReviewArea } from './review-area'
import { type DivisionOption, type Scope, ScopePicker, scopeReady, type WritableScopes } from './scope-picker'

const AREA_OF_TYPE: Record<string, ReviewArea> = { PRN: 'principles', BSL: 'baselines', ADR: 'adrs' }

async function copy(area: ReviewArea, code: string, scope: Scope): Promise<string> {
  const body = { scope }
  const params = { path: { code } }
  if (area === 'principles')
    return (await unwrap(api.POST('/api/v1/principles/{code}/copies', { params, body }))).code
  if (area === 'baselines')
    return (await unwrap(api.POST('/api/v1/baselines/{code}/copies', { params, body }))).code
  return (await unwrap(api.POST('/api/v1/adrs/{code}/copies', { params, body }))).code
}

/**
 * 승인본 내용으로 새 초안(053). 다른 고객사·부문의 규칙을 참고해 내 맥락용 초안을 만들 때 쓴다 —
 * 범위만 새로 고르고, 새 초안에는 출처가 남아 원본이 바뀌면 알림이 온다
 */
export function CopyAsDraftButton({
  area,
  code,
  writable,
  divisions,
  className,
}: {
  area: ReviewArea
  code: string
  writable: WritableScopes
  divisions: DivisionOption[]
  className?: string
}) {
  const t = useTranslations('copies')
  const router = useRouter()
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const first = writable.divisions[0]
  const [scope, setScope] = useState<Scope>(first ? { kind: 'clients', ids: [] } : { kind: 'common' })
  const [error, setError] = useState<string | null>(null)
  const create = useMutation({
    mutationFn: () => copy(area, code, scope),
    onSuccess: (created) => router.push(routes[area].edit(created)),
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <CatalogDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setError(null)
      }}
      size="lg"
      trigger={
        <Button type="button" variant="outline" className={cn('h-10 rounded-full', className)}>
          <CopyPlus aria-hidden strokeWidth={1.75} className="size-4" />
          {t('button')}
        </Button>
      }
      title={t('title', { code })}
      closeLabel={t('cancel')}
      description={t('lead')}
      descriptionClassName="text-sm text-muted"
    >
      <ScopePicker
        area={area}
        value={scope}
        onChange={setScope}
        divisions={divisions}
        writable={writable}
        onlyWritable
      />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="button" disabled={create.isPending || !scopeReady(scope)} onClick={() => create.mutate()}>
        {t('submit')}
      </Button>
    </CatalogDialog>
  )
}

const sourceKey = (code: string) => ['artifacts', code, 'source'] as const

/** 복사본의 원본 표시(053): 출처 링크, 원본에 새 판이 승인되면 비교 링크와 확인함 */
export function SourceNotice({ code }: { code: string }) {
  const t = useTranslations('copies.source')
  const problem = useProblemMessage()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: sourceKey(code),
    queryFn: async () =>
      (await unwrap(api.GET('/api/v1/artifacts/{code}/source', { params: { path: { code } } }))).source,
  })
  const ack = useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/artifacts/{code}/source-ack', { params: { path: { code } } })),
    onSuccess: (result) => queryClient.setQueryData(sourceKey(code), result.source),
  })
  const source = query.data
  if (!source) return null
  const area = AREA_OF_TYPE[source.type] ?? 'principles'
  const copied = `${source.code}@v${source.copiedVersionNo}`
  return (
    <div
      role="status"
      className={cn(
        'm-rise flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-4 py-2.5 text-sm',
        source.changed ? 'bg-amber-500/10' : 'bg-surface-2/60',
      )}
    >
      <Link2 aria-hidden strokeWidth={1.75} className="size-4 text-muted" />
      <span className="text-muted">{t('from')}</span>
      <Link
        href={routes[area].detail(source.code, source.copiedVersionNo)}
        className="font-bold text-link underline-offset-4 hover:underline"
      >
        {copied}
        {source.title ? ` ${source.title}` : ''}
      </Link>
      {source.deprecated ? <span className="text-xs font-bold text-muted">{t('deprecated')}</span> : null}
      {source.changed && source.approvedVersionNo !== null ? (
        <>
          <span className="font-bold text-amber-600 dark:text-amber-400">
            {t('changed', { from: source.ackedVersionNo, to: source.approvedVersionNo })}
          </span>
          <Link
            href={routes[area].compare(source.code, {
              a: source.ackedVersionNo,
              b: source.approvedVersionNo,
            })}
            className="inline-flex items-center gap-1 font-bold text-link underline-offset-4 hover:underline"
          >
            <GitCompare aria-hidden strokeWidth={1.75} className="size-3.5" />
            {t('compare')}
          </Link>
          {source.canAck ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="ml-auto rounded-full"
              disabled={ack.isPending}
              onClick={() => ack.mutate()}
            >
              <CheckCheck aria-hidden strokeWidth={1.75} className="size-4" />
              {t('ack')}
            </Button>
          ) : null}
        </>
      ) : null}
      {ack.error ? <span className="w-full text-xs text-danger">{problem(ack.error)}</span> : null}
    </div>
  )
}
