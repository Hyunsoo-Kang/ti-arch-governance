'use client'

import { TERM_LABEL_MAX } from '@tig/rules'
import type { Schemas } from '@tig/api-client'
import { Check, Pencil, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { HoldIconButton } from '@/shared/ui/motion/hold-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { termMeta } from './term-meta'

export type Term = Schemas['TaxonomyTermDetailDto']

function Switch({ checked, label, onChange }: { checked: boolean; label: string; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        'relative h-6 w-10 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none',
        checked ? 'bg-st-accepted' : 'bg-border',
      )}
    >
      <span
        aria-hidden
        className="absolute top-[3px] left-[3px] size-[18px] rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(0.34,1.5,0.64,1)]"
        style={{ transform: `translateX(${checked ? 16 : 0}px)` }}
      />
    </button>
  )
}

export function TermRow({
  term,
  editable,
  depth = 0,
  extra,
  locked = false,
  onRename,
  onToggle,
  onDelete,
}: {
  term: Term
  editable: boolean
  /** 1 = 소분류(들여 씀) */
  depth?: number
  extra?: ReactNode
  /** 소분류가 달린 대분류처럼 쓰임과 무관하게 지울 수 없을 때 */
  locked?: boolean
  onRename: (label: string) => void
  onToggle: () => void
  onDelete: () => Promise<unknown>
}) {
  const t = useTranslations('taxonomy')
  // 한 행은 한 번에 한 모드: 보기 · 이름 바꾸기 · 삭제 누르는 중 · 삭제 중(나가는 애니메이션)
  const [mode, setMode] = useState<'view' | 'renaming' | 'arming' | 'leaving'>('view')
  // 삭제가 실패하면 버튼을 새로 그려 다시 누를 수 있게 한다
  const [attempt, setAttempt] = useState(0)
  const renaming = mode === 'renaming'
  const arming = mode === 'arming'
  const leaving = mode === 'leaving'
  const [draft, setDraft] = useState(term.label)
  const { icon: Icon, tone } = termMeta(term.code)
  const usage = term.usage ?? 0
  const iconButton =
    'grid size-9 shrink-0 place-items-center rounded-full text-inherit transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'

  return (
    <li
      className={cn(
        'group flex min-h-[60px] items-center gap-2 px-3 py-2.5 transition-colors duration-300 sm:gap-3 sm:px-4',
        depth > 0 && 'min-h-[52px] bg-surface/30 pl-6 sm:pl-12',
        arming ? 'bg-danger/6' : 'hover:bg-surface-2/40',
        leaving && 'm-row-delete pointer-events-none',
      )}
      onAnimationEnd={(event) => {
        if (event.target !== event.currentTarget || !leaving) return
        onDelete().catch(() => {
          setMode('view')
          setAttempt((n) => n + 1)
        })
      }}
    >
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-lg transition-all duration-300',
          arming ? 'bg-danger/12 text-danger' : tone,
          !term.active && !arming && 'opacity-50 grayscale',
        )}
      >
        <Icon aria-hidden className="size-4" />
      </span>

      {renaming ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1.5"
          onSubmit={(event) => {
            event.preventDefault()
            onRename(draft)
            setMode('view')
          }}
        >
          <SpringyInput
            size="sm"
            label={t('label')}
            value={draft}
            maxLength={TERM_LABEL_MAX}
            autoFocus
            className="max-w-xs min-w-0 flex-1"
            onChange={(event) => setDraft(event.target.value)}
          />
          <button
            type="submit"
            aria-label={t('save')}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-action text-white hover:bg-action-hover"
          >
            <Check aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label={t('cancel')}
            onClick={() => {
              setMode('view')
              setDraft(term.label)
            }}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
          >
            <X aria-hidden className="size-4" />
          </button>
        </form>
      ) : (
        <>
          {/* 좁은 화면에서도 이름이 보이게 최소 폭을 두고, 코드는 넓은 화면에서만 보인다 */}
          <p className="flex min-w-24 flex-1 items-baseline gap-2">
            <span
              className={cn(
                'truncate text-sm font-bold transition-colors',
                arming ? 'text-danger' : term.active ? 'text-foreground' : 'text-muted',
              )}
            >
              {term.label}
            </span>
            <span
              className={cn(
                'truncate text-xs',
                arming ? 'font-bold text-danger/80' : 'hidden font-mono text-muted sm:inline',
              )}
            >
              {arming ? t('holding') : term.code}
            </span>
            {term.active || arming ? null : (
              <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
                {t('inactive')}
              </span>
            )}
          </p>
          <span
            className={cn(
              'hidden w-24 shrink-0 text-right text-xs sm:block',
              usage > 0 ? 'text-foreground' : 'text-muted',
            )}
          >
            {t('usage', { count: usage })}
          </span>
          {extra}
          {editable ? (
            <Switch checked={term.active} label={t('toggle', { label: term.label })} onChange={onToggle} />
          ) : null}
          <span className="flex items-center text-muted/70 transition-colors duration-200 group-hover:text-muted">
            <button
              type="button"
              aria-label={t('rename', { label: term.label })}
              title={t('renameItem')}
              onClick={() => setMode('renaming')}
              className={iconButton}
            >
              <Pencil aria-hidden className="size-4" />
            </button>
            {!editable ? null : usage === 0 && !locked ? (
              <HoldIconButton
                key={attempt}
                label={t('holdLabel', { label: term.label })}
                hint={t('holdDelete')}
                onHoldChange={(holding) => setMode(holding ? 'arming' : 'view')}
                onConfirm={() => setMode('leaving')}
              >
                <Trash2 aria-hidden className="size-4" />
              </HoldIconButton>
            ) : (
              <span
                title={t('deleteBlocked')}
                className={cn(
                  iconButton,
                  'cursor-not-allowed opacity-35 hover:bg-transparent hover:text-muted',
                )}
              >
                <Trash2 aria-hidden className="size-4" />
                <span className="sr-only">{t('deleteBlockedFor', { label: term.label })}</span>
              </span>
            )}
          </span>
        </>
      )}
    </li>
  )
}
