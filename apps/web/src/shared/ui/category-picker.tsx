'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'

export type SpecField = Schemas['SpecFieldDto']

export type CategoryOption = Pick<
  Schemas['TaxonomyTermDetailDto'],
  'id' | 'label' | 'parentId' | 'specTemplate'
>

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

/** 값은 항상 소분류 id */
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
