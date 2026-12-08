'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Pencil, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { parseAliases } from '@/shared/lib/aliases'
import { CatalogDialog } from '@/shared/ui/catalog-dialog'
import { type Client, clientKeys } from './queries'

type DivisionCode = Schemas['DivisionCode']
export type ClientDivisionOption = { code: DivisionCode; name: string }

const NAME_MAX = 80

/** 고객사 만들기. division을 주면 그 부문으로 고정한다(프로젝트·시스템 폼에서 부를 때) */
export function CreateClientDialog({
  divisions,
  division: fixed,
  onCreated,
  compact = false,
}: {
  divisions: ClientDivisionOption[]
  division?: DivisionCode | undefined
  onCreated?: (client: Client) => void
  compact?: boolean
}) {
  const t = useTranslations('clients')
  const problem = useProblemMessage()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [aliases, setAliases] = useState('')
  const [division, setDivision] = useState<DivisionCode | undefined>(fixed ?? divisions[0]?.code)
  const [error, setError] = useState<string | null>(null)
  const target = fixed ?? division
  const reset = () => {
    setName('')
    setAliases('')
    setError(null)
  }
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/clients', {
          body: { name: name.trim(), aliases: parseAliases(aliases), divisionCode: target ?? 'FIN' },
        }),
      ),
    onSuccess: async (client) => {
      setOpen(false)
      reset()
      await queryClient.invalidateQueries({ queryKey: clientKeys.all() })
      onCreated?.(client)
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
        compact ? (
          <Button type="button" variant="ghost" size="toolbar" disabled={!target}>
            <Plus aria-hidden strokeWidth={2} className="size-4" />
            {t('create')}
          </Button>
        ) : (
          <Button type="button" size="toolbar" className="rounded-full">
            <Plus aria-hidden strokeWidth={2} className="size-4" />
            {t('create')}
          </Button>
        )
      }
      title={t('createTitle')}
      closeLabel={t('cancel')}
      description={t('createLead')}
      descriptionClassName="text-sm text-muted"
    >
      {fixed ? null : (
        <SpringDropdown
          size="sm"
          label={t('division')}
          placeholder=""
          value={division}
          options={divisions.map((d) => ({ value: d.code, label: d.name }))}
          onChange={setDivision}
        />
      )}
      <SpringyInput
        label={t('name')}
        value={name}
        maxLength={NAME_MAX}
        onChange={(e) => setName(e.target.value)}
      />
      <SpringyInput label={t('aliases')} value={aliases} onChange={(e) => setAliases(e.target.value)} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button
        type="button"
        disabled={create.isPending || !name.trim() || !target}
        onClick={() => create.mutate()}
      >
        {t('createSubmit')}
      </Button>
    </CatalogDialog>
  )
}

export function EditClientDialog({ client }: { client: Client }) {
  const t = useTranslations('clients')
  const problem = useProblemMessage()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(client.name)
  const [aliases, setAliases] = useState(client.aliases.join(', '))
  const [active, setActive] = useState(client.active)
  const [error, setError] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/api/v1/clients/{id}', {
          params: { path: { id: client.id } },
          body: { name: name.trim(), aliases: parseAliases(aliases), active },
        }),
      ),
    onSuccess: async () => {
      setOpen(false)
      await queryClient.invalidateQueries({ queryKey: clientKeys.all() })
    },
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <CatalogDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button type="button" variant="ghost" size="toolbar" disabled={!client.canManage}>
          <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
          {t('edit')}
        </Button>
      }
      title={t('editTitle')}
      closeLabel={t('cancel')}
      description={t('editLead', { division: client.division.name })}
      descriptionClassName="text-sm text-muted"
    >
      <SpringyInput
        label={t('name')}
        value={name}
        maxLength={NAME_MAX}
        onChange={(e) => setName(e.target.value)}
      />
      <SpringyInput label={t('aliases')} value={aliases} onChange={(e) => setAliases(e.target.value)} />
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
