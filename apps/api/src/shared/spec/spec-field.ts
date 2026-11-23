import { z } from 'zod'
import { DomainError, type FieldError } from '../errors/domain-error.js'

/** 스펙 칸 형식(data-model SpecField.type) */
export const SPEC_TYPES = ['text', 'number', 'select', 'boolean', 'date'] as const
export type SpecType = (typeof SPEC_TYPES)[number]
/** 숫자 칸의 뜻: 이상·이하·같음(null) */
export const SPEC_BOUNDS = ['min', 'max'] as const
export type SpecBound = (typeof SPEC_BOUNDS)[number]

export const TEMPLATE_MAX = 12
export const SPECS_MAX = 20
export const LABEL_MAX = 40
export const VALUE_MAX = 200
const UNIT_MAX = 10
const OPTIONS_MAX = 20
const KEY = /^[a-z][a-z0-9_]{0,29}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const NUMBER = /^-?\d+(\.\d+)?$/

export const specFieldSchema = z
  .object({
    key: z.string().regex(KEY),
    label: z.string().min(1).max(LABEL_MAX),
    type: z.enum(SPEC_TYPES),
    unit: z.string().max(UNIT_MAX).nullable().default(null),
    bound: z.enum(SPEC_BOUNDS).nullable().default(null),
    options: z.array(z.string().min(1).max(LABEL_MAX)).max(OPTIONS_MAX).default([]),
  })
  .strict()

export type SpecField = z.infer<typeof specFieldSchema>

/** 항목 스펙 값(data-model Item.specs). 틀 칸의 이름·단위를 복사해 승인본의 뜻을 고정한다. */
export const specValueSchema = z
  .object({
    key: z.string().regex(KEY).nullable(),
    label: z.string().min(1).max(LABEL_MAX),
    type: z.enum(SPEC_TYPES),
    unit: z.string().max(UNIT_MAX).nullable(),
    bound: z.enum(SPEC_BOUNDS).nullable(),
    value: z.string().min(1).max(VALUE_MAX),
  })
  .strict()

export type SpecValue = z.infer<typeof specValueSchema>

/** 편집기 입력: 틀 칸이면 key, 자유 칸이면 key = null + label */
export interface SpecInput {
  key: string | null
  label?: string | null | undefined
  value: string
}

function invalid(errors: FieldError[]): DomainError {
  return new DomainError('validation', '스펙 오류', { errors })
}

/** 스펙 틀을 확인한다(관리자 편집, FR-032). */
export function checkTemplate(raw: unknown): SpecField[] {
  const result = z.array(specFieldSchema).max(TEMPLATE_MAX).safeParse(raw)
  if (!result.success)
    throw invalid([
      { field: 'specTemplate', message: `스펙 틀 형식이 올바르지 않습니다(칸 최대 ${TEMPLATE_MAX}개)` },
    ])
  const fields = result.data.map((f) => ({
    ...f,
    label: f.label.trim(),
    unit: f.type === 'number' ? f.unit?.trim() || null : null,
    bound: f.type === 'number' ? f.bound : null,
    options: f.type === 'select' ? [...new Set(f.options.map((o) => o.trim()))] : [],
  }))
  const errors: FieldError[] = []
  const keys = new Set<string>()
  fields.forEach((f, i) => {
    if (keys.has(f.key)) errors.push({ field: `specTemplate.${i}.key`, message: '칸 키가 겹칩니다' })
    keys.add(f.key)
    if (!f.label) errors.push({ field: `specTemplate.${i}.label`, message: '칸 이름이 필요합니다' })
    if (f.type === 'select' && f.options.length === 0)
      errors.push({ field: `specTemplate.${i}.options`, message: '선택 칸에는 보기가 하나 이상 필요합니다' })
  })
  if (errors.length > 0) throw invalid(errors)
  return fields
}

/** 저장된 틀을 읽는다(형식이 깨졌으면 빈 틀). */
export function readTemplate(raw: unknown): SpecField[] {
  const result = z.array(specFieldSchema).safeParse(raw ?? [])
  return result.success ? result.data : []
}

function checkValue(type: SpecType, value: string, options: readonly string[]): string | null {
  if (type === 'number' && !NUMBER.test(value)) return '숫자를 입력해 주세요'
  if (type === 'boolean' && value !== 'true' && value !== 'false') return '예 또는 아니오를 골라 주세요'
  if (type === 'date' && (!DATE.test(value) || Number.isNaN(Date.parse(value))))
    return '날짜 형식은 YYYY-MM-DD입니다'
  if (type === 'select' && !options.includes(value)) return '보기 중에서 골라 주세요'
  return null
}

/**
 * 항목 스펙 입력을 틀에 맞춰 정리한다(FR-033). 빈 값은 버리고, 틀 칸은 이름·형식·단위를 틀에서 복사하며,
 * 자유 칸은 텍스트다. 틀에 없는 키는 거부한다.
 */
export function normalizeSpecs(
  inputs: readonly SpecInput[],
  template: readonly SpecField[],
  field: string,
): SpecValue[] {
  const byKey = new Map(template.map((f) => [f.key, f]))
  const errors: FieldError[] = []
  const seen = new Set<string>()
  const result: SpecValue[] = []
  inputs.forEach((input, j) => {
    const value = input.value.trim()
    if (!value) return
    const at = `${field}.specs.${j}`
    if (value.length > VALUE_MAX) {
      errors.push({ field: at, message: `값은 ${VALUE_MAX}자 이하입니다` })
      return
    }
    if (input.key !== null) {
      const tmpl = byKey.get(input.key)
      if (!tmpl) {
        errors.push({ field: at, message: '이 카테고리에 없는 스펙 칸입니다' })
        return
      }
      if (seen.has(`key:${tmpl.key}`)) {
        errors.push({ field: at, message: '같은 스펙 칸이 두 번 있습니다' })
        return
      }
      seen.add(`key:${tmpl.key}`)
      const problem = checkValue(tmpl.type, value, tmpl.options)
      if (problem) {
        errors.push({ field: at, message: `${tmpl.label}: ${problem}` })
        return
      }
      result.push({
        key: tmpl.key,
        label: tmpl.label,
        type: tmpl.type,
        unit: tmpl.unit,
        bound: tmpl.bound,
        value,
      })
      return
    }
    const label = (input.label ?? '').trim()
    if (!label || label.length > LABEL_MAX) {
      errors.push({ field: at, message: `칸 이름은 1~${LABEL_MAX}자입니다` })
      return
    }
    if (seen.has(`label:${label}`)) {
      errors.push({ field: at, message: '같은 이름의 칸이 두 번 있습니다' })
      return
    }
    seen.add(`label:${label}`)
    result.push({ key: null, label, type: 'text', unit: null, bound: null, value })
  })
  if (result.length > SPECS_MAX)
    errors.push({ field: `${field}.specs`, message: `스펙은 최대 ${SPECS_MAX}개입니다` })
  if (errors.length > 0) throw invalid(errors)
  return result
}

/** 짧은 표시(예: `vCPU ≥ 4`, `메모리 ≥ 16GB`, `LTS만 허용: 예`) */
export function formatSpec(spec: Pick<SpecValue, 'label' | 'type' | 'unit' | 'bound' | 'value'>): string {
  if (spec.type === 'boolean') return `${spec.label}: ${spec.value === 'true' ? '예' : '아니오'}`
  if (spec.type === 'number') {
    const op = spec.bound === 'min' ? '≥' : spec.bound === 'max' ? '≤' : '='
    return `${spec.label} ${op} ${spec.value}${spec.unit ?? ''}`
  }
  return `${spec.label}: ${spec.value}`
}
