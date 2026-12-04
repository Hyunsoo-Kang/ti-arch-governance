'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { useState } from 'react'
import { QueryError } from '@/shared/ui/query-error'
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
      {/* 서버가 준 목록이 있으므로 다시 받기에 실패하면 옛 목록 위에 알린다(편집 중인 패널은 그대로) */}
      <div className="flex min-w-0 flex-col gap-3">
        <QueryError query={templates} compact />
        <TemplateList list={list} selectedId={selectedId} onSelect={select} />
      </div>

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
