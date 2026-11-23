'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'

export type SpecField = Schemas['SpecFieldDto']

/** 기술 카테고리 선택지(대분류·소분류 모두). 소분류는 parentId와 스펙 틀을 가진다. */
export interface CategoryOption {
  id: string
  label: string
  parentId: string | null
  specTemplate: SpecField[]
}

export const subcategoriesOf = (categories: readonly CategoryOption[], parentId: string) =>
  categories.filter((c) => c.parentId === parentId)

export const topCategories = (categories: readonly CategoryOption[]) =>
  categories.filter((c) => c.parentId === null && subcategoriesOf(categories, c.id).length > 0)

export function templateOf(categories: readonly CategoryOption[], id: string): SpecField[] {
  return categories.find((c) => c.id === id)?.specTemplate ?? []
}

/** "클라우드 › 컴퓨팅" */
export function categoryPath(categories: readonly CategoryOption[], id: string): string {
  const leaf = categories.find((c) => c.id === id)
  const parent = leaf?.parentId ? categories.find((c) => c.id === leaf.parentId) : undefined
  return [parent?.label, leaf?.label].filter(Boolean).join(' › ')
}

/** 대분류 → 소분류 두 단계로 고른다(FR-031). 값은 항상 소분류 id. */
export function CategoryPicker({
  categories,
  value,
  onChange,
  disabled,
}: {
  categories: readonly CategoryOption[]
  value: string
  onChange: (categoryId: string) => void
  disabled?: boolean
}) {
  const t = useTranslations('categoryPicker')
  const tops = topCategories(categories)
  const leaf = categories.find((c) => c.id === value)
  const top = leaf?.parentId ?? undefined
  const subs = top ? subcategoriesOf(categories, top) : []
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <SpringDropdown
        size="sm"
        label={t('top')}
        placeholder="—"
        value={top}
        disabled={disabled}
        options={tops.map((c) => ({ value: c.id, label: c.label }))}
        onChange={(id) => onChange(subcategoriesOf(categories, id)[0]?.id ?? '')}
      />
      <SpringDropdown
        size="sm"
        label={t('sub')}
        placeholder="—"
        value={leaf?.parentId ? leaf.id : undefined}
        disabled={disabled || subs.length === 0}
        options={subs.map((c) => ({ value: c.id, label: c.label }))}
        onChange={onChange}
      />
    </span>
  )
}
