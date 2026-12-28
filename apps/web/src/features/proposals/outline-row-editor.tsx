'use client'

import { OUTLINE_LIMITS } from '@tig/rules'
import {
  ArrowDown,
  ArrowUp,
  Check,
  IndentDecrease,
  IndentIncrease,
  type LucideIcon,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input, inputShellSmClass, InputShellInput, Textarea } from '@/shared/ui/field'
import {
  branchEnd,
  canIndent,
  canMove,
  canOutdent,
  insertAfter,
  moveRow,
  newRow,
  type OutlinePrinciple,
  type OutlineRow,
  plainName,
  removeRow,
  renameRow,
  shiftRow,
  shortLabel,
  togglePrinciple,
} from './outline-model'

function Tool({
  icon: Icon,
  label,
  disabled = false,
  onClick,
}: {
  icon: LucideIcon
  label: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon aria-hidden className="size-4" />
    </Button>
  )
}

/** 줄 하나 고치기: 제목·작성 요지·원칙, 그리고 순서와 단계 */
export function OutlineRowEditor({
  rows,
  index,
  number,
  principles,
  placedCodes,
  contentIds,
  contentEditor,
  onChange,
  onSelect,
}: {
  rows: OutlineRow[]
  index: number
  number: string
  principles: OutlinePrinciple[]
  /** 목차 어딘가에 이미 들어간 원칙 */
  placedCodes: ReadonlySet<string>
  /** 제안서 내용이 있는 줄. 지울 때 한 번 더 묻는다 */
  contentIds: ReadonlySet<string>
  /** 끝 항목의 캐치프레이즈와 장표 */
  contentEditor: ReactNode
  onChange: (rows: OutlineRow[]) => void
  onSelect: (id: string | null) => void
}) {
  const t = useTranslations('proposals.row')
  const [q, setQ] = useState('')
  const [confirming, setConfirming] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const row = rows[index]
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
  }, [])
  if (!row) return null

  const replace = (next: OutlineRow) => onChange(rows.map((r, i) => (i === index ? next : r)))
  const remove = () => {
    onChange(removeRow(rows, index))
    onSelect(null)
  }
  const losesContent = rows.slice(index, branchEnd(rows, index)).some((r) => contentIds.has(r.id))
  const full = rows.length >= OUTLINE_LIMITS.rows
  const add = (level: number) => {
    const next = newRow(level)
    onChange(
      level > row.level
        ? [...rows.slice(0, index + 1), next, ...rows.slice(index + 1)]
        : insertAfter(rows, index, next),
    )
    onSelect(next.id)
  }
  const known = new Set(principles.map((p) => p.code))
  const hidden = row.principles.filter((c) => !known.has(c))
  const needle = q.trim().toLowerCase()
  const shown = principles
    .filter((p) => !needle || `${p.code} ${p.name}`.toLowerCase().includes(needle))
    .sort((a, b) => Number(row.principles.includes(b.code)) - Number(row.principles.includes(a.code)))

  return (
    <section
      aria-label={t('label', { number })}
      className="flex flex-col gap-4 rounded-2xl border bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-sm font-black text-primary tabular-nums">{number}</p>
        <div className="flex flex-wrap items-center gap-0.5">
          <Tool
            icon={ArrowUp}
            label={t('up')}
            disabled={!canMove(rows, index, -1)}
            onClick={() => onChange(moveRow(rows, index, -1))}
          />
          <Tool
            icon={ArrowDown}
            label={t('down')}
            disabled={!canMove(rows, index, 1)}
            onClick={() => onChange(moveRow(rows, index, 1))}
          />
          <Tool
            icon={IndentDecrease}
            label={t('outdent')}
            disabled={!canOutdent(rows, index)}
            onClick={() => onChange(shiftRow(rows, index, -1))}
          />
          <Tool
            icon={IndentIncrease}
            label={t('indent')}
            disabled={!canIndent(rows, index)}
            onClick={() => onChange(shiftRow(rows, index, 1))}
          />
          <Tool
            icon={Trash2}
            label={t('remove')}
            onClick={() => (losesContent ? setConfirming(true) : remove())}
          />
        </div>
      </div>
      {confirming ? (
        <Alert tone="error">
          <span className="flex flex-wrap items-center justify-between gap-2">
            {t('removeContent')}
            <span className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
                {t('keep')}
              </Button>
              <Button type="button" size="sm" onClick={remove}>
                {t('removeAll')}
              </Button>
            </span>
          </span>
        </Alert>
      ) : null}

      <Field label={t('title')}>
        {(field) => (
          <Input
            {...field}
            ref={titleRef}
            uiSize="sm"
            value={row.title}
            maxLength={OUTLINE_LIMITS.title}
            onChange={(e) => replace(renameRow(row, e.target.value))}
          />
        )}
      </Field>
      <Field label={t('gist')}>
        {(field) => (
          <Textarea
            {...field}
            uiSize="sm"
            rows={2}
            value={row.gist}
            maxLength={OUTLINE_LIMITS.gist}
            placeholder={t('gistPlaceholder')}
            onChange={(e) => replace({ ...row, gist: e.target.value })}
          />
        )}
      </Field>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1.5 text-sm font-bold">{t('principles', { n: row.principles.length })}</legend>
        {principles.length > 0 ? (
          <>
            <div className={inputShellSmClass}>
              <Search aria-hidden className="size-4 shrink-0 text-muted" />
              <InputShellInput
                type="text"
                inputMode="search"
                aria-label={t('search')}
                placeholder={t('search')}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <ul className="max-h-60 overflow-y-auto overscroll-contain rounded-lg bg-background p-1">
              {shown.map((p) => {
                const checked = row.principles.includes(p.code)
                return (
                  <li key={p.code}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] hover:bg-surface">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => replace(togglePrinciple(row, p.code))}
                        className="size-4 shrink-0 accent-[var(--color-action)]"
                      />
                      <span className="shrink-0 font-mono text-xs text-muted">{shortLabel(p)}</span>
                      <span className={cn('min-w-0 flex-1 truncate', checked && 'font-bold')}>
                        {plainName(p)}
                      </span>
                      {!placedCodes.has(p.code) ? (
                        <span className="shrink-0 text-[11px] font-bold text-st-needs">{t('unplaced')}</span>
                      ) : null}
                    </label>
                  </li>
                )
              })}
              {shown.length === 0 ? (
                <li className="px-2 py-3 text-center text-xs text-muted">{t('noMatch')}</li>
              ) : null}
            </ul>
          </>
        ) : (
          <p className="text-xs text-muted">{t('noPrinciples')}</p>
        )}
        {hidden.length > 0 ? (
          <p className="text-xs text-muted">{t('hidden', { codes: hidden.join(', ') })}</p>
        ) : null}
      </fieldset>

      {contentEditor}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={full} onClick={() => add(row.level)}>
          <Plus aria-hidden className="size-4" />
          {t('addSibling')}
        </Button>
        {row.level < OUTLINE_LIMITS.levels ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={full}
            onClick={() => add(row.level + 1)}
          >
            <Plus aria-hidden className="size-4" />
            {t('addChild')}
          </Button>
        ) : null}
        <Button type="button" size="sm" className="ml-auto" onClick={() => onSelect(null)}>
          <Check aria-hidden className="size-4" />
          {t('done')}
        </Button>
      </div>
    </section>
  )
}
