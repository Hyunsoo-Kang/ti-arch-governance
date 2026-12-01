'use client'

import { useMutation } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Plus, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'

type Field = Schemas['SpecFieldDto']
type SpecType = Field['type']
const TYPES: readonly SpecType[] = ['text', 'number', 'select', 'boolean', 'date']
const MAX = 12
const input =
  'h-9 w-full rounded-lg border bg-background px-2.5 text-[13px] focus:border-primary focus:outline-none'

interface Row {
  id: string
  key: string
  label: string
  type: SpecType
  unit: string
  bound: 'none' | 'min' | 'max'
  options: string
}

const toRow = (f: Field): Row => ({
  id: crypto.randomUUID(),
  key: f.key,
  label: f.label,
  type: f.type,
  unit: f.unit ?? '',
  bound: f.bound ?? 'none',
  options: f.options.join(', '),
})

/** 칸 이름에서 키를 만든다(영문·숫자가 없으면 순번) */
function keyOf(label: string, index: number, taken: Set<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/^[^a-z]+/, '')
      .slice(0, 24) || `field${index + 1}`
  let key = base
  for (let n = 2; taken.has(key); n++) key = `${base}_${n}`
  return key
}

/** 소분류 스펙 틀 편집(FR-032, 관리자) */
export function SpecTemplateEditor({
  term,
  onSaved,
}: {
  term: { id: string; label: string; specTemplate: Field[] }
  onSaved: () => Promise<unknown>
}) {
  const t = useTranslations('taxonomy.spec')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<Row[]>(() => term.specTemplate.map(toRow))
  const [error, setError] = useState<string | null>(null)
  const set = (index: number, patch: Partial<Row>) =>
    setRows((list) => list.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  const save = useMutation({
    mutationFn: () => {
      const taken = new Set<string>()
      const specTemplate = rows
        .filter((r) => r.label.trim())
        .map((r, index) => {
          const key = r.key || keyOf(r.label, index, taken)
          taken.add(key)
          return {
            key,
            label: r.label.trim(),
            type: r.type,
            unit: r.type === 'number' ? r.unit.trim() || null : null,
            bound: r.type === 'number' && r.bound !== 'none' ? r.bound : null,
            options:
              r.type === 'select'
                ? r.options
                    .split(',')
                    .map((o) => o.trim())
                    .filter(Boolean)
                : [],
          }
        })
      return unwrap(
        api.PATCH('/api/v1/taxonomy/terms/{termId}', {
          params: { path: { termId: term.id } },
          body: { specTemplate },
        }),
      )
    },
    onSuccess: async () => {
      setError(null)
      await onSaved()
      setOpen(false)
    },
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setRows(term.specTemplate.map(toRow))
      }}
    >
      <Dialog.Trigger asChild>
        <Button type="button" variant="ghost" size="toolbar" className="shrink-0 whitespace-nowrap">
          <SlidersHorizontal aria-hidden strokeWidth={1.75} className="size-4" />
          {/* 좁은 화면에서는 아이콘·개수만 보이고 이름은 화면 읽기에 남긴다 */}
          <span className="sr-only sm:not-sr-only">{t('button')}</span>
          <span className="text-xs text-muted tabular-nums">{term.specTemplate.length}</span>
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-lg font-black text-brand">
              {t('title', { label: term.label })}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-sm leading-relaxed text-muted">{t('lead')}</Dialog.Description>
          {rows.length === 0 ? <p className="text-sm text-muted">{t('empty')}</p> : null}
          <ul className="flex flex-col gap-2">
            {rows.map((row, index) => (
              <li key={row.id} className="flex flex-wrap items-end gap-2 rounded-xl border bg-background p-3">
                <label className="flex w-44 flex-col gap-1 text-xs text-muted">
                  {t('label')}
                  <input
                    className={input}
                    maxLength={40}
                    value={row.label}
                    onChange={(e) => set(index, { label: e.target.value })}
                  />
                </label>
                <SpringDropdown
                  size="sm"
                  label={t('type')}
                  placeholder=""
                  value={row.type}
                  options={TYPES.map((type) => ({ value: type, label: t(`types.${type}`) }))}
                  onChange={(type) => set(index, { type })}
                />
                {row.type === 'number' ? (
                  <>
                    <SpringDropdown
                      size="sm"
                      label={t('bound')}
                      placeholder=""
                      value={row.bound}
                      options={(['none', 'min', 'max'] as const).map((b) => ({
                        value: b,
                        label: t(`bounds.${b}`),
                      }))}
                      onChange={(bound) => set(index, { bound })}
                    />
                    <label className="flex w-20 flex-col gap-1 text-xs text-muted">
                      {t('unit')}
                      <input
                        className={input}
                        maxLength={10}
                        value={row.unit}
                        onChange={(e) => set(index, { unit: e.target.value })}
                      />
                    </label>
                  </>
                ) : null}
                {row.type === 'select' ? (
                  <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-muted">
                    {t('options')}
                    <input
                      className={input}
                      value={row.options}
                      onChange={(e) => set(index, { options: e.target.value })}
                    />
                  </label>
                ) : null}
                <span className="ml-auto self-center font-mono text-[11px] text-muted">{row.key}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('remove', { label: row.label || String(index + 1) })}
                  onClick={() => setRows((list) => list.filter((_, i) => i !== index))}
                >
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            size="toolbar"
            className="self-start"
            disabled={rows.length >= MAX}
            onClick={() =>
              setRows((list) => [
                ...list,
                {
                  id: crypto.randomUUID(),
                  key: '',
                  label: '',
                  type: 'text',
                  unit: '',
                  bound: 'none',
                  options: '',
                },
              ])
            }
          >
            <Plus aria-hidden className="size-4" />
            {t('add')}
          </Button>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>
            {t('save')}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
