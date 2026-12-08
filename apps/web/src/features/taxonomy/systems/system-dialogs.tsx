'use client'

import { SYSTEM_NAME_MAX } from '@tig/rules'

import { useMutation } from '@tanstack/react-query'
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
import { type ClientRef, ClientSelect } from '@/shared/clients/client-select'

type Sys = Schemas['SystemDto']
type DivisionCode = Schemas['DivisionCode']
export type DivisionOption = { code: DivisionCode; name: string }

export function EditSystemDialog({
  system,
  divisions,
  onDone,
}: {
  system: Sys
  divisions: DivisionOption[]
  onDone: () => void
}) {
  const t = useTranslations('taxonomy.system')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(system.name)
  const [aliases, setAliases] = useState(system.aliases.join(', '))
  const [division, setDivision] = useState<DivisionCode>(system.division.code)
  const [client, setClient] = useState<ClientRef>(system.client)
  const [active, setActive] = useState(system.active)
  const [error, setError] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/api/v1/systems/{id}', {
          params: { path: { id: system.id } },
          body: {
            name: name.trim(),
            aliases: parseAliases(aliases),
            divisionCode: division,
            clientId: client?.id ?? null,
            active,
          },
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
        <Button type="button" variant="ghost" size="toolbar" disabled={system.mergedInto !== null}>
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
        maxLength={SYSTEM_NAME_MAX}
        onChange={(e) => setName(e.target.value)}
      />
      <SpringyInput label={t('aliases')} value={aliases} onChange={(e) => setAliases(e.target.value)} />
      <SpringDropdown
        label={t('division')}
        placeholder=""
        value={division}
        options={divisions.map((d) => ({ value: d.code, label: d.name }))}
        onChange={(next) => {
          setDivision(next)
          if (next !== division) setClient(null)
        }}
      />
      <ClientSelect size="sm" division={division} value={client} onChange={setClient} canCreate />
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

export function CreateSystemDialog({
  divisions,
  onDone,
}: {
  divisions: DivisionOption[]
  onDone: () => void
}) {
  const t = useTranslations('taxonomy.system')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [aliases, setAliases] = useState('')
  const [division, setDivision] = useState<DivisionCode>(divisions[0]?.code ?? 'COMMON')
  const [client, setClient] = useState<ClientRef>(null)
  const [error, setError] = useState<string | null>(null)
  const reset = () => {
    setName('')
    setAliases('')
    setClient(null)
    setError(null)
  }
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/systems', {
          body: {
            name: name.trim(),
            aliases: parseAliases(aliases),
            divisionCode: division,
            clientId: client?.id ?? null,
          },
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
        maxLength={SYSTEM_NAME_MAX}
        onChange={(e) => setName(e.target.value)}
      />
      <SpringyInput label={t('aliases')} value={aliases} onChange={(e) => setAliases(e.target.value)} />
      <SpringDropdown
        size="sm"
        label={t('division')}
        placeholder=""
        value={division}
        options={divisions.map((d) => ({ value: d.code, label: d.name }))}
        onChange={(next) => {
          setDivision(next)
          if (next !== division) setClient(null)
        }}
      />
      <ClientSelect size="sm" division={division} value={client} onChange={setClient} canCreate />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="button" disabled={create.isPending || !name.trim()} onClick={() => create.mutate()}>
        {t('createSubmit')}
      </Button>
    </CatalogDialog>
  )
}
