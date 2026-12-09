'use client'

import { useQuery } from '@tanstack/react-query'
import { Building2, Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { clientQueries } from '@/shared/clients/queries'
import { cn } from '@/shared/lib/cn'
import { isScopeCode, type ScopeCode } from '@/shared/lib/divisions'
import type { ReviewArea } from './review-area'

export type { ScopeCode }
/** 적용 범위(053): 전사 공통, 사업부문, 고객사. 고객사 범위의 codes는 서버가 채운 고객사 부문(읽기 전용) */
export type Scope =
  | { kind: 'common' }
  | { kind: 'divisions'; codes: ScopeCode[] }
  | { kind: 'clients'; ids: string[]; codes?: ScopeCode[] }
export interface DivisionOption {
  code: ScopeCode
  name: string
}
export type WritableScopes = { common: boolean; divisions: ScopeCode[] }

/** 서버 버전의 범위를 편집 상태로 옮긴다. 모르는 부문 코드는 버린다 */
export function scopeOf(scope: { kind: string; codes?: string[]; ids?: string[] }): Scope {
  if (scope.kind === 'common') return { kind: 'common' }
  const codes = (scope.codes ?? []).filter(isScopeCode)
  if (scope.kind === 'clients') return { kind: 'clients', ids: scope.ids ?? [], codes }
  return { kind: 'divisions', codes }
}

export const scopeReady = (scope: Scope) =>
  scope.kind === 'common' || (scope.kind === 'divisions' ? scope.codes : scope.ids).length > 0

/** 범위가 걸친 부문(프로젝트 고르기 등). 전사 공통은 빈 목록 */
export const scopeDivisionCodes = (scope: Scope): ScopeCode[] =>
  scope.kind === 'common' ? [] : (scope.codes ?? [])

const pill = 'h-9 rounded-full border px-4 text-sm font-bold transition-colors disabled:opacity-40'

export function ScopePicker({
  area,
  value,
  onChange,
  divisions,
  writable,
  disabled = false,
  onlyWritable = false,
}: {
  area: ReviewArea
  value: Scope
  onChange: (scope: Scope) => void
  divisions: DivisionOption[]
  writable: WritableScopes
  disabled?: boolean
  /** 새로 만들기 화면: 쓸 수 없는 선택지는 감춘다(편집 화면은 흐리게 보인다) */
  onlyWritable?: boolean
}) {
  const t = useTranslations(`${area}.editor.scope`)
  const tc = useTranslations('clients.scope')
  const clients = useQuery({ ...clientQueries.list(), enabled: value.kind === 'clients' || !disabled })
  const codes = value.kind === 'divisions' ? value.codes : []
  const ids = value.kind === 'clients' ? value.ids : []
  const canClients = writable.divisions.length > 0
  const shownDivisions = onlyWritable
    ? divisions.filter((d) => writable.divisions.includes(d.code))
    : divisions
  // 쓸 수 있는 부문의 사용 중인 고객사 + 이미 고른 고객사(사용 중지·남의 부문이어도 빠뜨리지 않는다)
  const options = (clients.data ?? []).filter(
    (c) => ids.includes(c.id) || (c.active && writable.divisions.some((d) => d === c.division.code)),
  )
  const toggleDivision = (code: ScopeCode) =>
    onChange({
      kind: 'divisions',
      codes: codes.includes(code) ? codes.filter((c) => c !== code) : [...codes, code],
    })
  // 고른 고객사의 부문도 함께 둔다(프로젝트 고르기 등 화면 쪽 용도). 서버는 고객사로 다시 채운다
  const toggleClient = (id: string) => {
    const next = ids.includes(id) ? ids.filter((c) => c !== id) : [...ids, id]
    const codes = (clients.data ?? [])
      .filter((c) => next.includes(c.id))
      .map((c) => c.division.code)
      .filter(isScopeCode)
    onChange({ kind: 'clients', ids: next, codes: [...new Set(codes)] })
  }

  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1 text-sm font-black text-brand">{t('label')}</legend>
      <p className="text-xs text-muted">{t('hint')}</p>
      <div className="flex flex-wrap gap-2">
        {!onlyWritable || writable.common ? (
          <button
            type="button"
            aria-pressed={value.kind === 'common'}
            disabled={!writable.common && value.kind !== 'common'}
            onClick={() => onChange({ kind: 'common' })}
            className={cn(
              pill,
              value.kind === 'common'
                ? 'border-primary bg-primary text-white'
                : 'bg-background hover:bg-surface-2',
            )}
          >
            {t('common')}
          </button>
        ) : null}
        {shownDivisions.map((d) => {
          const on = codes.includes(d.code)
          const can = writable.divisions.includes(d.code)
          return (
            <button
              key={d.code}
              type="button"
              aria-pressed={on}
              disabled={!can}
              title={can ? undefined : t('noPermission')}
              onClick={() => toggleDivision(d.code)}
              className={cn(
                pill,
                'disabled:cursor-not-allowed',
                on ? 'border-primary bg-primary/10 text-brand' : 'bg-background hover:bg-surface-2',
              )}
            >
              {d.name}
            </button>
          )
        })}
        {canClients || value.kind === 'clients' ? (
          <button
            type="button"
            aria-pressed={value.kind === 'clients'}
            disabled={!canClients}
            onClick={() => {
              if (value.kind !== 'clients') onChange({ kind: 'clients', ids: [] })
            }}
            className={cn(
              pill,
              'inline-flex items-center gap-1.5',
              value.kind === 'clients'
                ? 'border-primary bg-primary text-white'
                : 'bg-background hover:bg-surface-2',
            )}
          >
            <Building2 aria-hidden strokeWidth={1.75} className="size-4" />
            {tc('kind')}
          </button>
        ) : null}
      </div>

      {value.kind === 'clients' ? (
        <div className="m-rise flex flex-col gap-2 rounded-xl bg-surface-2/60 p-3">
          <p className="text-xs text-muted">{tc('hint')}</p>
          {clients.isPending ? (
            <p className="text-xs text-muted">{tc('loading')}</p>
          ) : options.length === 0 ? (
            <p className="text-xs text-muted">{tc('none')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {options.map((c, i) => {
                const on = ids.includes(c.id)
                const can = c.active && writable.divisions.some((d) => d === c.division.code)
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    disabled={!can && !on}
                    onClick={() => toggleClient(c.id)}
                    style={{ animationDelay: `${i * 30}ms` }}
                    className={cn(
                      'm-rise inline-flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-bold transition-colors disabled:opacity-40',
                      on ? 'border-primary bg-primary/10 text-brand' : 'bg-background hover:bg-surface-2',
                    )}
                  >
                    {on ? <Check aria-hidden className="size-3.5" /> : null}
                    {c.name}
                    <span className="text-xs font-medium text-muted">{c.division.name}</span>
                    {!c.active ? (
                      <span className="text-xs font-medium text-muted">{tc('inactive')}</span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      ) : null}

      {!scopeReady(value) ? (
        <p role="alert" className="text-xs text-danger">
          {value.kind === 'clients' ? tc('empty') : t('empty')}
        </p>
      ) : null}
    </fieldset>
  )
}
