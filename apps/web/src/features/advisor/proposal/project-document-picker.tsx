'use client'

import { useQuery } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'
import { Skeleton } from '@/shared/ui/skeleton'

export const PROPOSAL_DOCUMENTS_MAX = 3
/** 제안 입력으로 읽을 수 있는 문서(서버 ProposalDocuments와 같은 규칙) */
const KINDS = new Set(['rfp', 'minutes', 'other'])
const READABLE = new Set(['pdf', 'docx', 'pptx'])

export interface PickedDocument {
  id: string
  sendMode: 'original' | 'masked_text'
  confirmedUnmasked: boolean
}

/** 054 제안 초안 입력: 프로젝트에 올린 문서(052)에서 1~3개, 문서마다 전송 방식 */
export function ProjectDocumentPicker({
  projectId,
  value,
  onChange,
  max = PROPOSAL_DOCUMENTS_MAX,
}: {
  projectId: string | null
  value: PickedDocument[]
  onChange: (value: PickedDocument[]) => void
  /** 고를 수 있는 문서 수(056 회의록에서 찾기는 1) */
  max?: number
}) {
  const t = useTranslations('advisor.new.proposalDocs')
  const list = useQuery({
    queryKey: ['project-documents', projectId],
    enabled: projectId !== null,
    queryFn: () =>
      unwrap(api.GET('/api/v1/projects/{id}/documents', { params: { path: { id: projectId ?? '' } } })),
  })
  if (!projectId) return <p className="text-sm text-muted">{t('needProject')}</p>
  if (list.isPending) return <Skeleton className="h-24 rounded-xl" />
  const usable = (list.data?.series ?? []).filter(
    (s) => KINDS.has(s.kind) && READABLE.has(s.latest.mediaType),
  )
  if (usable.length === 0) return <p className="text-sm text-muted">{t('empty')}</p>
  const picked = (id: string) => value.find((v) => v.id === id)
  const toggle = (id: string) =>
    onChange(
      picked(id)
        ? value.filter((v) => v.id !== id)
        : max === 1
          ? [{ id, sendMode: 'masked_text', confirmedUnmasked: false }]
          : value.length < max
            ? [...value, { id, sendMode: 'masked_text', confirmedUnmasked: false }]
            : value,
    )
  const patch = (id: string, change: Partial<PickedDocument>) =>
    onChange(value.map((v) => (v.id === id ? { ...v, ...change } : v)))
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {usable.map((s) => {
          const doc = s.latest
          const on = picked(doc.id)
          const full = !on && max > 1 && value.length >= max
          return (
            <li
              key={s.seriesId}
              className={cn(
                'flex flex-col gap-2 rounded-xl border px-3 py-2.5 transition-colors',
                on ? 'border-primary/40 bg-background' : 'bg-surface',
                full && 'opacity-50',
              )}
            >
              <div className="flex items-center gap-3">
                <SpringCheckbox label={s.title} checked={!!on} onCheckedChange={() => toggle(doc.id)} />
                <FileText aria-hidden className="size-4 shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{s.title}</span>
                <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
                  {t(`kind.${s.kind as 'rfp'}`)} · {t('revision', { n: doc.revision })}
                </span>
              </div>
              {on ? (
                <div className="flex flex-col gap-1.5 pl-8 text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={on.sendMode === 'masked_text'}
                      onChange={() => patch(doc.id, { sendMode: 'masked_text', confirmedUnmasked: false })}
                    />
                    {t('masked')}
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={on.sendMode === 'original'}
                      onChange={() => patch(doc.id, { sendMode: 'original' })}
                    />
                    {t('original')}
                  </label>
                  {on.sendMode === 'original' ? (
                    <label className="flex items-start gap-2 rounded-lg bg-st-needs/10 px-2.5 py-2 text-st-needs">
                      <input
                        type="checkbox"
                        checked={on.confirmedUnmasked}
                        onChange={(e) => patch(doc.id, { confirmedUnmasked: e.target.checked })}
                        className="mt-0.5"
                      />
                      {t('consent')}
                    </label>
                  ) : null}
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
      {max > 1 && value.length >= max ? <p className="text-xs text-muted">{t('max')}</p> : null}
    </div>
  )
}
