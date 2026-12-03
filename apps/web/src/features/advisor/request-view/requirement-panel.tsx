'use client'

import type { Schemas } from '@tig/api-client'
import { ChevronDown, Download, EyeOff, FileText } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { advisorRoutes } from '../advisor-routes'
import { fileSize } from './file-size'

/** 보낸 요구사항(가림 처리 원문)과 첨부. 진행·확인 화면에서는 펼친 채, 결과 화면에서는 접힌 채 시작한다 */
export function Requirement({
  request,
  defaultOpen,
}: {
  request: Schemas['AiRequestDto']
  defaultOpen: boolean
}) {
  const t = useTranslations('advisor.request')
  const masked = Object.values(request.redactions).reduce((a, b) => a + b, 0)
  if (!request.requirement && request.attachments.length === 0) return null
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-surface p-5 shadow-card">
      {request.requirement ? (
        <details open={defaultOpen} className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-bold text-foreground [&::-webkit-details-marker]:hidden">
            <FileText aria-hidden className="size-4 shrink-0 text-link" />
            <span>{t('requirement')}</span>
            {masked > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
                <EyeOff aria-hidden className="size-3" />
                {t('masked', { n: masked })}
              </span>
            ) : null}
            <ChevronDown
              aria-hidden
              className="ml-auto size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <p className="mt-3 max-h-[28rem] overflow-y-auto rounded-xl bg-background p-4 text-sm leading-7 break-keep whitespace-pre-line text-foreground/85">
            {request.requirement}
          </p>
        </details>
      ) : null}
      {request.attachments.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold text-muted">{t('files')}</p>
          <ul aria-label={t('attachmentsLabel')} className="flex flex-col gap-1.5">
            {request.attachments.map((a) => (
              <li key={a.id}>
                <a
                  href={advisorRoutes.attachmentDownload(a.id)}
                  className="group/file flex items-center gap-3 rounded-xl bg-background px-3 py-2 text-sm font-bold text-foreground transition-colors hover:bg-surface-2"
                >
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 font-mono text-[10px] font-black text-link uppercase"
                  >
                    {a.mediaType}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{a.fileName}</span>
                  <span className="shrink-0 text-xs font-medium text-muted">
                    {a.pageCount ? `${t('pages', { n: a.pageCount })} · ` : ''}
                    {fileSize(a.sizeBytes)}
                  </span>
                  <Download
                    aria-hidden
                    className="size-4 shrink-0 text-muted transition-transform group-hover/file:translate-y-0.5 motion-reduce:transition-none"
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
