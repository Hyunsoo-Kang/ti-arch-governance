'use client'

import type { Schemas } from '@tig/api-client'
import { ATTACHMENT_MAX_BYTES as MAX_BYTES, ATTACHMENT_PER_REQUEST as MAX_FILES } from '@tig/rules'
import { FileText, Image as ImageIcon, Loader2, Presentation, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { FileDrop } from '@/shared/ui/motion/file-drop'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { SpringCheckbox } from '@/shared/ui/motion/spring-checkbox'

type Attachment = Schemas['AttachmentDto']
type Media = Schemas['AttachmentMediaType']

export interface PickedAttachment {
  key: string
  name: string
  state: 'uploading' | 'ready' | 'rejected'
  error?: string
  attachment?: Attachment
  sendMode: 'original' | 'masked_text'
  confirmed: boolean
}

const SEND_MODES = ['original', 'masked_text'] as const
const ACCEPT = '.pdf,.docx,.pptx,.png,.jpg,.jpeg'

function mediaOf(name: string): Media | null {
  const ext = name.toLowerCase().split('.').pop() ?? ''
  if (ext === 'jpg' || ext === 'jpeg') return 'jpeg'
  return (['pdf', 'docx', 'pptx', 'png'] as const).find((m) => m === ext) ?? null
}

/** 그림·개인정보가 있어 원본으로 보내려면 확인이 필요한지(FR-001b) */
export const needsConsent = (p: PickedAttachment): boolean =>
  p.state === 'ready' &&
  p.sendMode === 'original' &&
  Boolean(p.attachment && (p.attachment.hasImages || p.attachment.pdfTextHasPersonalData))

/**
 * 첨부 고르기(FR-001a): 서명 URL로 저장소에 직접 올리고(research R4) 서버가 확인한다. 그림이 든 파일은 원본 전송 확인,
 * PDF·Office는 "가린 글만 보내기"를 고를 수 있다.
 */
export function AttachmentPicker({
  value,
  onChange,
}: {
  value: PickedAttachment[]
  onChange: (next: PickedAttachment[] | ((prev: PickedAttachment[]) => PickedAttachment[])) => void
}) {
  const t = useTranslations('advisor.attach')
  const problem = useProblemMessage()
  const patch = (key: string, next: Partial<PickedAttachment>) =>
    onChange((list) => list.map((p) => (p.key === key ? { ...p, ...next } : p)))

  async function add(files: File[]) {
    const room = MAX_FILES - value.length
    for (const file of files.slice(0, Math.max(0, room))) {
      const key = `${file.name}-${file.size}-${Math.random()}`
      const media = mediaOf(file.name)
      const base: PickedAttachment = {
        key,
        name: file.name,
        state: 'uploading',
        sendMode: 'original',
        confirmed: false,
      }
      onChange((list) => [...list, base])
      if (!media || file.size > MAX_BYTES) {
        patch(key, { state: 'rejected', error: media ? t('tooBig') : t('badType') })
        continue
      }
      try {
        const issued = await unwrap(
          api.POST('/api/v1/advisor/attachments', {
            body: { fileName: file.name, mediaType: media, sizeBytes: file.size },
          }),
        )
        const put = await fetch(issued.uploadUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
        })
        if (!put.ok) throw new Error(t('uploadFailed'))
        const attachment = await unwrap(
          api.POST('/api/v1/advisor/attachments/{id}/confirm', { params: { path: { id: issued.id } } }),
        )
        patch(key, { state: 'ready', attachment })
      } catch (cause) {
        patch(key, { state: 'rejected', error: problem(cause) })
      }
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <FileDrop
        title={t('drop')}
        accept={ACCEPT}
        disabled={value.length >= MAX_FILES}
        onFiles={(files) => void add(files)}
      >
        <span>{t('limits')}</span>
        <span>{t('shapesHint')}</span>
      </FileDrop>
      {value.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {value.map((p) => {
            const a = p.attachment
            const Icon = /\.pptx$/i.test(p.name)
              ? Presentation
              : /\.(png|jpe?g)$/i.test(p.name)
                ? ImageIcon
                : FileText
            const textual = a && (a.mediaType === 'pdf' || a.mediaType === 'docx' || a.mediaType === 'pptx')
            const masked = a ? Object.values(a.textRedactions).reduce((x, y) => x + y, 0) : 0
            return (
              <li
                key={p.key}
                className={cn(
                  'm-rise flex flex-col gap-2 rounded-xl border bg-background px-4 py-3 transition-colors',
                  p.state === 'rejected' && 'm-ch-nope border-danger/40',
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon aria-hidden className="size-5 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">{p.name}</span>
                  {p.state === 'uploading' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                      <Loader2 aria-hidden className="size-3.5 animate-spin" />
                      {t('uploading')}
                    </span>
                  ) : p.state === 'ready' && a ? (
                    <span className="text-xs text-muted tabular-nums">
                      {a.pageCount ? t('pages', { n: a.pageCount }) : ''}
                      {masked > 0 ? ` · ${t('masked', { n: masked })}` : ''}
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-danger">{p.error}</span>
                  )}
                  <button
                    type="button"
                    aria-label={t('remove', { name: p.name })}
                    onClick={() => onChange((list) => list.filter((x) => x.key !== p.key))}
                    className="rounded-full p-1 text-muted hover:bg-surface-2 hover:text-foreground"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </div>
                {p.state === 'ready' && textual ? (
                  <SegmentedControl
                    label={t('sendMode')}
                    size="sm"
                    tone="soft"
                    className="pl-8"
                    value={p.sendMode}
                    options={SEND_MODES.map((mode) => ({ value: mode, label: t(`mode.${mode}`) }))}
                    onChange={(sendMode) => patch(p.key, { sendMode, confirmed: false })}
                  />
                ) : null}
                {p.state === 'ready' &&
                a &&
                p.sendMode === 'original' &&
                (a.hasImages || a.pdfTextHasPersonalData) ? (
                  <div className="flex items-start gap-2.5 pl-8">
                    <SpringCheckbox
                      label={t('consent')}
                      checked={p.confirmed}
                      onCheckedChange={(confirmed) => patch(p.key, { confirmed })}
                      className="mt-0.5"
                    />
                    <span className="text-xs leading-relaxed text-muted">
                      {a.pdfTextHasPersonalData ? t('consentPersonal') : t('consentImages')}
                    </span>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
