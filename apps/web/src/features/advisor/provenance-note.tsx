'use client'

import { useQuery } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

/** 버전에 남은 AI 제안 출처(FR-019, US5-4): "AI 제안으로 추가(AI-…)" */
export function ProvenanceNote({ code, versionNo }: { code: string; versionNo: number }) {
  const t = useTranslations('advisor.provenance')
  const rows = useQuery({
    queryKey: ['advisor-provenance', code, versionNo],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/advisor/drafts/{code}/v/{versionNo}/provenance', {
          params: { path: { code, versionNo } },
        }),
      ),
  })
  if (!rows.data || rows.data.length === 0) return null
  return (
    <section
      aria-label={t('title')}
      className="flex flex-col gap-1.5 rounded-xl border border-action/30 bg-action/5 p-3"
    >
      {rows.data.map((r) => (
        <p key={`${r.requestId}-${r.createdAt}`} className="flex items-start gap-2 text-xs text-foreground">
          <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0 text-action" />
          <Link href={`/advisor/${r.requestId}`} className="hover:underline">
            {r.action === 'adr_draft_created'
              ? t('adr_draft_created', { id: r.displayId })
              : t('ground_added', { id: r.displayId, citation: r.citation ?? '' })}
          </Link>
        </p>
      ))}
    </section>
  )
}
