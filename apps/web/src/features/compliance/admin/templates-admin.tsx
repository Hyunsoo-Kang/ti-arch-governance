'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { useState } from 'react'
import { complianceKeys, complianceQueries } from '../queries'
import { NewTemplatePanel } from './new-template-panel'
import { NEW_TEMPLATE } from './panel-styles'
import { TemplateList } from './template-list'
import { TemplatePanel } from './template-panel'

type Template = Schemas['TemplateDto']

export function TemplatesAdmin({
  initial,
  initialTemplateId,
}: {
  initial: Template[]
  initialTemplateId?: string
}) {
  const queryClient = useQueryClient()
  const templates = useQuery({ ...complianceQueries.templates(), initialData: initial })
  const list = templates.data
  const [selectedId, setSelectedId] = useState<string | null>(
    (initialTemplateId && initial.some((tpl) => tpl.id === initialTemplateId) ? initialTemplateId : null) ??
      initial[0]?.id ??
      (initial.length === 0 ? NEW_TEMPLATE : null),
  )
  const selected = list.find((tpl) => tpl.id === selectedId) ?? null
  const refresh = () => queryClient.invalidateQueries({ queryKey: complianceKeys.templates() })
  const select = (id: string) => {
    setSelectedId(id)
    const url = new URL(window.location.href)
    if (id === NEW_TEMPLATE) url.searchParams.delete('template')
    else url.searchParams.set('template', id)
    window.history.replaceState(null, '', `${url.pathname}${url.search}`)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <TemplateList list={list} selectedId={selectedId} onSelect={select} />

      <div className="min-w-0">
        {selectedId === NEW_TEMPLATE ? (
          <NewTemplatePanel
            onCreated={(created) => {
              queryClient.setQueryData(complianceQueries.templates().queryKey, (old) => [
                ...(old ?? []),
                created,
              ])
              select(created.id)
              void refresh()
            }}
            onCancel={list[0] ? () => select(list[0]?.id ?? NEW_TEMPLATE) : undefined}
          />
        ) : selected ? (
          <TemplatePanel
            key={`${selected.id}:${selected.version.versionNo}:${selected.approvalLine.versionNo}`}
            template={selected}
            onChanged={() => void refresh()}
          />
        ) : null}
      </div>
    </div>
  )
}
