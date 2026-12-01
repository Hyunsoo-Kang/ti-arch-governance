'use client'

import type { Schemas } from '@tig/api-client'
import { Check, ClipboardList, Link2, PauseCircle, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type CSSProperties, useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'

type StartResult = Schemas['StartResultDto']

const ROW = 48

/** 좁은 화면이면 출발 마디·부채꼴을 줄인다 */
function useCompact(): boolean {
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)')
    const sync = () => setCompact(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  return compact
}

/**
 * 시작 진행 애니메이션(T028): 왼쪽 평가표 마디에서 시스템마다 선이 뻗어 나가고, 결과가 오면
 * 선이 이어지며 시스템 옆에 평가(CMP-NNNN)가 하나씩 생긴다. 이미 있는 평가는 점선·호박색으로 안내한다.
 * 움직임 줄이기 설정이면 선이 흐르지 않고 곧바로 그려진다.
 */
export function StartFlow({
  open,
  mode,
  templateLabel,
  systems,
  result,
  error,
  onClose,
}: {
  open: boolean
  mode: 'start' | 'add'
  templateLabel: string
  systems: { id: string; name: string }[]
  /** null이면 아직 만드는 중 */
  result: StartResult | null
  error: string | null
  onClose: () => void
}) {
  const t = useTranslations('compliance.campaigns.start')
  const running = result === null && error === null
  const created = new Map((result?.created ?? []).map((c) => [c.systemId, c.code]))
  const skipped = new Map((result?.skipped ?? []).map((s) => [s.systemId, s]))
  const height = Math.max(systems.length, 1) * ROW
  const sourceY = height / 2
  const compact = useCompact()
  const SOURCE = compact ? 48 : 112
  const FAN = compact ? 40 : 132
  // 열리고 한 프레임 뒤에 선을 그리기 시작한다(전환이 보이게)
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    if (!open) return
    const id = window.requestAnimationFrame(() => setDrawn(true))
    return () => window.cancelAnimationFrame(id)
  }, [open])

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (!next && !running ? onClose() : undefined)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/60 backdrop-blur-[3px]" />
        <Dialog.Content
          onEscapeKeyDown={(event) => (running ? event.preventDefault() : undefined)}
          onPointerDownOutside={(event) => (running ? event.preventDefault() : undefined)}
          className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-hidden rounded-3xl bg-surface p-6 shadow-card focus:outline-none"
        >
          <style>{FLOW_CSS}</style>
          <div className="flex items-start justify-between gap-4">
            <div aria-live="polite">
              <p className="text-[11px] font-black tracking-[0.3em] text-link">
                {running ? 'STARTING' : error ? 'FAILED' : 'STARTED'}
              </p>
              <Dialog.Title className="mt-1 text-xl font-black text-brand">
                {running
                  ? t('title')
                  : error
                    ? t('failed')
                    : mode === 'add'
                      ? t('titleAdded')
                      : t('titleDone')}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted">
                {result
                  ? `${t('createdCount', { n: result.created.length })} · ${t('skippedCount', { n: result.skipped.length })}`
                  : t('lead')}
              </Dialog.Description>
            </div>
            {running ? null : (
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label={t('done')}>
                  <X aria-hidden className="size-4" />
                </Button>
              </Dialog.Close>
            )}
          </div>

          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="-mx-2 min-h-0 overflow-y-auto px-2">
            <div
              role="img"
              aria-label={t('flowLabel')}
              className="relative"
              style={{ height, paddingLeft: FAN + SOURCE }}
            >
              {/* 출발 마디: 평가표 */}
              <span
                aria-hidden
                className="absolute left-0 z-10 flex -translate-y-1/2 flex-col items-center gap-1 rounded-2xl bg-[linear-gradient(135deg,#0f2a86,#2a63d8)] px-2 py-3 text-center text-white shadow-card"
                style={{ top: sourceY, width: SOURCE }}
              >
                {running ? (
                  <span className="absolute inset-0 rounded-2xl ring-2 ring-cyan/60 motion-safe:animate-ping" />
                ) : null}
                <ClipboardList aria-hidden className="size-5" />
                {compact ? null : (
                  <span className="line-clamp-2 text-[11px] leading-tight font-bold">{templateLabel}</span>
                )}
              </span>
              <svg
                aria-hidden
                width={FAN}
                height={height}
                className="absolute top-0 overflow-visible"
                style={{ left: SOURCE }}
                viewBox={`0 0 ${FAN} ${height}`}
              >
                {systems.map((system, i) => {
                  const y = i * ROW + ROW / 2
                  const isSkipped = skipped.has(system.id)
                  const isCreated = created.has(system.id)
                  return (
                    <path
                      key={system.id}
                      d={`M 0 ${sourceY} C ${FAN * 0.55} ${sourceY}, ${FAN * 0.45} ${y}, ${FAN} ${y}`}
                      pathLength={1}
                      fill="none"
                      strokeWidth={isCreated ? 2 : 1.5}
                      strokeLinecap="round"
                      className={cn(
                        'transition-[stroke-dashoffset,stroke,opacity] duration-700 ease-[cubic-bezier(.22,1,.36,1)]',
                        running && 'cmp-flow-march stroke-primary/60',
                        isCreated && 'stroke-primary',
                        isSkipped && 'stroke-st-needs',
                        error && 'stroke-muted/40',
                      )}
                      style={{
                        strokeDasharray: running ? '0.03 0.03' : isSkipped ? '0.02 0.025' : '1 1',
                        strokeDashoffset: drawn ? 0 : 1,
                        transitionDelay: `${Math.min(i, 24) * 55}ms`,
                      }}
                    />
                  )
                })}
              </svg>
              <ol className="relative">
                {systems.map((system, i) => {
                  const code = created.get(system.id)
                  const skip = skipped.get(system.id)
                  const delay: CSSProperties = {
                    animationDelay: `${300 + Math.min(i, 24) * 70}ms`,
                    animationFillMode: 'both',
                  }
                  return (
                    <li key={system.id} className="flex items-center gap-3" style={{ height: ROW }}>
                      <span
                        aria-hidden
                        className={cn(
                          'size-2.5 shrink-0 rounded-full transition-colors duration-500',
                          code ? 'bg-primary' : skip ? 'bg-st-needs' : 'bg-surface-2',
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-foreground">
                        {system.name}
                      </span>
                      {code ? (
                        <Link
                          href={`/compliance/${code}`}
                          aria-label={t('open', { code })}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 py-1 font-mono text-[11px] font-black text-white shadow-sm animate-in fade-in zoom-in-50 hover:bg-action-hover"
                          style={delay}
                        >
                          <Check aria-hidden className="size-3" strokeWidth={3} />
                          {code}
                        </Link>
                      ) : skip ? (
                        <span
                          className="inline-flex shrink-0 items-center gap-1 animate-in fade-in slide-in-from-right-2"
                          style={delay}
                        >
                          <span className="text-[11px] font-bold text-st-needs">
                            {skip.reason === 'exists' ? t('exists') : t('inactive')}
                          </span>
                          {skip.reason === 'exists' && skip.code ? (
                            <Link
                              href={`/compliance/${skip.code}`}
                              aria-label={`${t('exists')} ${t('open', { code: skip.code })}`}
                              className="inline-flex items-center gap-1 rounded-full border border-st-needs/50 px-2.5 py-1 font-mono text-[11px] font-black text-st-needs hover:bg-st-needs/10"
                            >
                              <Link2 aria-hidden className="size-3" />
                              {skip.code}
                            </Link>
                          ) : (
                            <PauseCircle aria-hidden className="size-4 text-muted" />
                          )}
                        </span>
                      ) : running ? (
                        <span
                          className="inline-flex h-6 w-24 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-bold text-muted motion-safe:animate-pulse"
                          style={{ animationDelay: `${(i % 6) * 120}ms` }}
                        >
                          {t('pending')}
                        </span>
                      ) : (
                        <span className="w-24 shrink-0 text-center text-xs text-muted">—</span>
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>
          </div>

          {result && result.skipped.some((s) => s.reason === 'exists') ? (
            <p className="rounded-xl bg-st-needs/10 px-4 py-2.5 text-xs leading-relaxed text-foreground">
              {t('existsHint')}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button className="rounded-full" disabled={running} onClick={onClose}>
              {t('done')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 만드는 동안 선을 따라 점선이 흐른다(움직임 줄이기면 멈춤) */
const FLOW_CSS = `
@keyframes cmp-flow-march { to { stroke-dashoffset: -0.6; } }
@media (prefers-reduced-motion: no-preference) {
  .cmp-flow-march { animation: cmp-flow-march 1.6s linear infinite; }
}
`
