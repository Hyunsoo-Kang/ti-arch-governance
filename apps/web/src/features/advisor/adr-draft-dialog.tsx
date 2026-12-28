'use client'

import { TITLE_MAX } from '@tig/rules'

import type { Schemas } from '@tig/api-client'
import { FilePlus2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input, Textarea } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { routes } from '@/shared/lib/routes'
import type { AdviceSection } from './advice-sections'

type Advice = NonNullable<Schemas['AiRequestDto']['advice']>
type Preview = Schemas['AdrDraftPreviewDto']
/** ADR로 이어질 만한 구역. 빈칸(047)은 "먼저 정할 결정"이라 맨 앞 — 질문·가정은 결정이 아니라 뺀다 */
const SECTIONS = [
  'gaps',
  'decisions',
  'directions',
  'technologies',
  'principles',
  'current',
  'risks',
  'similar',
] as const satisfies readonly AdviceSection[]

/** 권고 → ADR 초안(US5, FR-017): 고르기 → 미리보기(고칠 수 있음) → 확인해야 만든다 */
export function AdrDraftDialog({
  requestId,
  advice,
  open: controlled,
  onOpenChange,
  initialKeys,
  triggerClassName,
}: {
  requestId: string
  advice: Advice
  /** 결과 화면 버튼이 열 때(009 FR-013). 없으면 스스로 연다 */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** 미리 고를 주장 key. 새 배열이 오면 고른 것을 바꾼다 */
  initialKeys?: readonly string[]
  triggerClassName?: string
}) {
  const t = useTranslations('advisor.apply')
  const problem = useProblemMessage()
  const router = useRouter()
  const [own, setOwn] = useState(false)
  const open = controlled ?? own
  const [picked, setPicked] = useState<string[]>([])
  const [preview, setPreview] = useState<Preview | null>(null)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const claims = SECTIONS.flatMap((s) => advice.sections[s])
  const [seenKeys, setSeenKeys] = useState(initialKeys)
  if (initialKeys !== seenKeys) {
    setSeenKeys(initialKeys)
    if (initialKeys && initialKeys.length > 0) {
      setPicked(claims.filter((c) => initialKeys.includes(c.key)).map((c) => c.key))
      setPreview(null)
    }
  }
  const setOpen = (next: boolean) => {
    if (controlled === undefined) setOwn(next)
    onOpenChange?.(next)
  }

  async function loadPreview() {
    setError(null)
    try {
      setPreview(
        await unwrap(
          api.GET('/api/v1/advisor/requests/{id}/adr-draft-preview', {
            params: { path: { id: requestId }, query: { claims: picked.join(',') } },
          }),
        ),
      )
    } catch (cause) {
      setError(problem(cause))
    }
  }

  async function create() {
    if (!preview) return
    setState('loading')
    setError(null)
    try {
      const created = await unwrap(
        api.POST('/api/v1/advisor/requests/{id}/adr-draft', {
          params: { path: { id: requestId } },
          body: preview,
        }),
      )
      setState('success')
      router.push(routes.adrs.edit(created.code))
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setPreview(null)
          setError(null)
        }
      }}
    >
      <Dialog.Trigger asChild>
        <Button type="button" className={cn('rounded-full', triggerClassName)}>
          <FilePlus2 aria-hidden className="size-4" />
          {t('open')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('title')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('lead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          {!preview ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-bold">{t('pick')}</legend>
              <ul className="flex max-h-80 flex-col gap-1.5 overflow-y-auto">
                {claims.map((c) => (
                  <li
                    key={c.key}
                    className="flex items-start gap-3 rounded-xl border bg-background px-3 py-2.5"
                  >
                    <SpringCheckbox
                      label={`${c.key} ${c.statement}`}
                      checked={picked.includes(c.key)}
                      onCheckedChange={(on) =>
                        setPicked((list) => (on ? [...list, c.key] : list.filter((k) => k !== c.key)))
                      }
                      className="mt-0.5"
                    />
                    <span className="text-sm leading-relaxed">
                      <span className="mr-2 font-mono text-xs text-muted">{c.key}</span>
                      {c.statement}
                    </span>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : (
            <div className="flex flex-col gap-4">
              <Field label={t('titleField')}>
                {(props) => (
                  <Input
                    {...props}
                    maxLength={TITLE_MAX}
                    value={preview.title}
                    onChange={(event) => setPreview({ ...preview, title: event.target.value })}
                  />
                )}
              </Field>
              <label className="flex flex-col gap-1.5 text-sm font-bold">
                {t('context')}
                <Textarea
                  rows={6}
                  maxLength={4000}
                  value={preview.context}
                  onChange={(event) => setPreview({ ...preview, context: event.target.value })}
                  className="font-normal"
                />
              </label>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-bold">{t('options')}</span>
                <ul className="flex flex-wrap gap-1.5">
                  {preview.options.map((o) => (
                    <li key={o.name} className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">
                      {o.name}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-sm">
                <span className="font-bold">{t('decision')}</span>
                <span className="mt-1 block text-muted">{preview.decision}</span>
              </p>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-bold">{t('grounds')}</span>
                {preview.grounds.length === 0 ? (
                  <span className="text-xs text-muted">{t('noGrounds')}</span>
                ) : (
                  <p className="font-mono text-xs text-foreground">{preview.grounds.join(' · ')}</p>
                )}
              </div>
            </div>
          )}
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            {preview ? (
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={() => setPreview(null)}
              >
                {t('back')}
              </Button>
            ) : (
              <Dialog.Close asChild>
                <Button type="button" variant="outline" className="rounded-full">
                  {t('cancel')}
                </Button>
              </Dialog.Close>
            )}
            <div className="w-36">
              {preview ? (
                <LoadingButton
                  type="button"
                  state={state}
                  successLabel={t('created')}
                  onClick={() => void create()}
                >
                  {t('create')}
                </LoadingButton>
              ) : (
                <Button
                  type="button"
                  className="w-full rounded-full"
                  disabled={picked.length === 0}
                  onClick={() => void loadPreview()}
                >
                  {t('preview')}
                </Button>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
