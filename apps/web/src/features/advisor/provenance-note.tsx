'use client'

import { useQuery } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { advisorQueries } from './queries'
import { routes } from '@/shared/lib/routes'

/** 버전에 남은 AI 제안 출처(FR-019, US5-4): "AI 제안으로 추가(AI-…)" */
export function ProvenanceNote({ code, versionNo }: { code: string; versionNo: number }) {
  const t = useTranslations('advisor.provenance')
  const rows = useQuery(advisorQueries.provenance(code, versionNo))
  if (!rows.data || rows.data.length === 0) return null
  return (
    <section
      aria-label={t('title')}
      className="flex flex-col gap-1.5 rounded-xl border border-action/30 bg-action/5 p-3"
    >
      {rows.data.map((r) => (
        <p key={`${r.requestId}-${r.createdAt}`} className="flex items-start gap-2 text-xs text-foreground">
          <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0 text-action" />
          <Link href={routes.advisor.detail(r.requestId)} className="hover:underline">
            {r.action === 'adr_draft_created'
              ? r.requestKind === 'proposal'
                ? t('adr_draft_from_proposal', { id: r.displayId, keys: r.claimKeys.join(', ') })
                : t('adr_draft_created', { id: r.displayId })
              : t('ground_added', { id: r.displayId, citation: r.citation ?? '' })}
          </Link>
        </p>
      ))}
    </section>
  )
}
