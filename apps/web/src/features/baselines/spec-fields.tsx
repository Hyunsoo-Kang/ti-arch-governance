'use client'

import { Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { cn } from '@/shared/lib/cn'
import { DatePicker } from '@/shared/ui/date-picker/date-picker'
import { Input } from '@/shared/ui/field'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import type { SpecField } from '@/shared/ui/category-picker'

export interface CustomSpec {
  id: string
  label: string
  value: string
}

const SPEC_MAX = 20

/** 숫자 칸 이름 옆 표시(이상·이하) */
function boundMark(field: SpecField): string {
  return field.bound === 'min' ? '≥' : field.bound === 'max' ? '≤' : ''
}

function Field({
  field,
  value,
  disabled,
  onChange,
}: {
  field: SpecField
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  const t = useTranslations('baselines.editor.specs')
  const id = useId()
  const caption = (
    <>
      {field.label}
      {field.type === 'number' && (field.bound || field.unit) ? (
        <span className="ml-1 text-muted/80">{[boundMark(field), field.unit].filter(Boolean).join(' ')}</span>
      ) : null}
    </>
  )
  if (field.type === 'select' || field.type === 'boolean') {
    const options =
      field.type === 'boolean'
        ? [
            { value: 'true', label: t('yes') },
            { value: 'false', label: t('no') },
          ]
        : field.options.map((o) => ({ value: o, label: o }))
    return (
      <SpringDropdown
        size="sm"
        label={field.label}
        placeholder="—"
        value={value || 'none'}
        disabled={disabled}
        options={[{ value: 'none', label: t('unset') }, ...options]}
        onChange={(next) => onChange(next === 'none' ? '' : next)}
      />
    )
  }
  return (
    <div className="flex w-40 flex-col gap-1 text-xs text-muted">
      <label htmlFor={id} className="truncate">
        {caption}
      </label>
      {field.type === 'date' ? (
        <DatePicker uiSize="sm" id={id} value={value} disabled={disabled} onChange={onChange} />
      ) : (
        <Input
          uiSize="sm"
          id={id}
          inputMode={field.type === 'number' ? 'decimal' : undefined}
          maxLength={200}
          className={cn(field.type === 'number' && 'tabular-nums')}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  )
}

export function SpecFields({
  template,
  values,
  custom,
  disabled,
  onChange,
}: {
  template: readonly SpecField[]
  values: Record<string, string>
  custom: readonly CustomSpec[]
  disabled: boolean
  onChange: (values: Record<string, string>, custom: CustomSpec[]) => void
}) {
  const t = useTranslations('baselines.editor.specs')
  const full = template.length + custom.length >= SPEC_MAX
  if (template.length === 0 && custom.length === 0 && disabled) return null
  return (
    <fieldset className="flex flex-col gap-2 rounded-lg bg-surface/60 px-3 py-2.5">
      <legend className="sr-only">{t('title')}</legend>
      <span aria-hidden className="text-[11px] font-bold tracking-wide text-muted">
        {t('title')}
      </span>
      {template.length > 0 ? (
        <div className="flex flex-wrap items-end gap-2">
          {template.map((field) => (
            <Field
              key={field.key}
              field={field}
              value={values[field.key] ?? ''}
              disabled={disabled}
              onChange={(value) => onChange({ ...values, [field.key]: value }, [...custom])}
            />
          ))}
        </div>
      ) : null}
      {custom.map((spec, index) => (
        <div key={spec.id} className="flex flex-wrap items-center gap-2">
          <Input
            uiSize="sm"
            aria-label={t('customLabel')}
            placeholder={t('customLabel')}
            maxLength={40}
            className="w-40"
            value={spec.label}
            disabled={disabled}
            onChange={(event) =>
              onChange(
                values,
                custom.map((c, i) => (i === index ? { ...c, label: event.target.value } : c)),
              )
            }
          />
          <Input
            uiSize="sm"
            aria-label={t('customValue', { label: spec.label || t('customLabel') })}
            placeholder={t('customValuePlaceholder')}
            maxLength={200}
            className="w-56"
            value={spec.value}
            disabled={disabled}
            onChange={(event) =>
              onChange(
                values,
                custom.map((c, i) => (i === index ? { ...c, value: event.target.value } : c)),
              )
            }
          />
          <button
            type="button"
            disabled={disabled}
            aria-label={t('removeCustom', { label: spec.label || t('customLabel') })}
            onClick={() =>
              onChange(
                values,
                custom.filter((_, i) => i !== index),
              )
            }
            className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 disabled:opacity-40"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </div>
      ))}
      {disabled || full ? null : (
        <button
          type="button"
          onClick={() => onChange(values, [...custom, { id: crypto.randomUUID(), label: '', value: '' }])}
          className="inline-flex h-8 items-center gap-1 self-start rounded-full px-2.5 text-xs font-medium text-muted hover:bg-surface-2 hover:text-foreground"
        >
          <Plus aria-hidden className="size-3.5" />
          {t('addCustom')}
        </button>
      )}
    </fieldset>
  )
}
