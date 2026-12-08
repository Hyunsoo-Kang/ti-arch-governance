'use client'

import { TECH_NAME_MAX } from '@tig/rules'

import { useMutation } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Pencil, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { type CategoryOption, CategoryPicker } from '@/shared/ui/category-picker'
import { Alert } from '@/shared/ui/field'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { parseAliases } from '@/shared/lib/aliases'
import { CatalogDialog } from '@/shared/ui/catalog-dialog'

type Tech = Schemas['TechnologyDto']

function CategoryField({
  categories,
  value,
  onChange,
}: {
  categories: CategoryOption[]
  value: string
  onChange: (id: string) => void
}) {
  const t = useTranslations('taxonomy.technology')
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-muted">{t('category')}</span>
      <CategoryPicker categories={categories} value={value} onChange={onChange} />
    </div>
  )
}

export function EditTechnologyDialog({
  tech,
  categories,
  onDone,
}: {
  tech: Tech
  categories: CategoryOption[]
  onDone: () => void
}) {
  const t = useTranslations('taxonomy.technology')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(tech.name)
  const [aliases, setAliases] = useState(tech.aliases.join(', '))
  const [category, setCategory] = useState(tech.defaultCategory.id)
  const [active, setActive] = useState(tech.active)
  const [error, setError] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/api/v1/technologies/{id}', {
          params: { path: { id: tech.id } },
          body: { name: name.trim(), aliases: parseAliases(aliases), defaultCategoryId: category, active },
        }),
      ),
    onSuccess: () => {
      setOpen(false)
      onDone()
    },
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <CatalogDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          type="button"
          variant="ghost"
          size="toolbar"
          className="shrink-0 whitespace-nowrap"
          disabled={tech.mergedInto !== null}
        >
          <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
          {t('edit')}
        </Button>
      }
      title={t('editTitle')}
      closeLabel={t('cancel')}
      description={t('editTitle')}
      descriptionClassName="sr-only"
    >
      <SpringyInput
        label={t('name')}
        value={name}
        maxLength={TECH_NAME_MAX}
        onChange={(e) => setName(e.target.value)}
      />
      <SpringyInput label={t('aliases')} value={aliases} onChange={(e) => setAliases(e.target.value)} />
      <CategoryField categories={categories} value={category} onChange={setCategory} />
      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-[var(--primary)]"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
        />
        {t('activeToggle')}
      </label>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="button" disabled={save.isPending || !name.trim()} onClick={() => save.mutate()}>
        {t('save')}
      </Button>
    </CatalogDialog>
  )
}

export function CreateTechnologyDialog({
  categories,
  onDone,
}: {
  categories: CategoryOption[]
  onDone: () => void
}) {
  const t = useTranslations('taxonomy.technology')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [aliases, setAliases] = useState('')
  const [category, setCategory] = useState('')
  const [error, setError] = useState<string | null>(null)
  const reset = () => {
    setName('')
    setAliases('')
    setCategory('')
    setError(null)
  }
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/technologies', {
          body: { name: name.trim(), aliases: parseAliases(aliases), defaultCategoryId: category },
        }),
      ),
    onSuccess: () => {
      setOpen(false)
      reset()
      onDone()
    },
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <CatalogDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
      trigger={
        <Button type="button" size="toolbar" className="rounded-full">
          <Plus aria-hidden strokeWidth={2} className="size-4" />
          {t('create')}
        </Button>
      }
      title={t('createTitle')}
      closeLabel={t('cancel')}
      description={t('createLead')}
      descriptionClassName="text-sm text-muted"
    >
      <SpringyInput
        label={t('name')}
        value={name}
        maxLength={TECH_NAME_MAX}
        onChange={(e) => setName(e.target.value)}
      />
      <SpringyInput label={t('aliases')} value={aliases} onChange={(e) => setAliases(e.target.value)} />
      <CategoryField categories={categories} value={category} onChange={setCategory} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button
        type="button"
        disabled={create.isPending || !name.trim() || !category}
        onClick={() => create.mutate()}
      >
        {t('createSubmit')}
      </Button>
    </CatalogDialog>
  )
}
