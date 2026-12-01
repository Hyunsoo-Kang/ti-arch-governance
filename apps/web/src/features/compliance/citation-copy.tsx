'use client'

import { Check, Link2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Citation } from '@/shared/ui/citation'
import { assessmentCitation } from './citation-text'

export { actionCitation, assessmentCitation, itemCitation } from './citation-text'

const COPIED_MS = 1500

/** 평가 인용 칩(006 FR-045): 누르면 `CMP-0031@v1 제목`을 복사한다 */
export function AssessmentCitation({
  code,
  versionNo,
  title,
}: {
  code: string
  versionNo: number
  title: string
}) {
  const citation = assessmentCitation(code, versionNo)
  return <Citation citation={citation} copyText={`${citation} ${title}`} />
}

/**
 * 작은 인용 복사 단추(006 FR-045): 항목(`CMP-0031@v1 K-3`)·시정 조치(`CMP-0031@v1 A-1 제목`) 줄 옆에 붙는다.
 * 눈에는 짧은 표식(K-3·A-1)만, 화면 읽기에는 복사할 인용 전체를 알린다.
 */
export function CopyCitationButton({
  text,
  mark,
  className,
}: {
  /** 복사할 인용 전체 */
  text: string
  /** 단추에 보일 짧은 표식(K-3·A-1). 없으면 고리 아이콘만 */
  mark?: string
  className?: string
}) {
  const t = useTranslations('compliance.detail.citation')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), COPIED_MS)
    return () => window.clearTimeout(id)
  }, [copied])

  return (
    <>
      <button
        type="button"
        aria-label={t('copy', { citation: text })}
        title={text}
        onClick={(event) => {
          event.stopPropagation()
          void navigator.clipboard.writeText(text).then(() => setCopied(true))
        }}
        className={cn(
          'group inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 font-mono text-[11px] font-bold text-muted transition-colors hover:bg-surface-2 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          className,
        )}
      >
        {mark}
        {copied ? (
          <Check aria-hidden className="m-check-pop size-3.5 text-st-accepted" />
        ) : (
          <Link2 aria-hidden className="size-3.5" />
        )}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? t('copied') : ''}
      </span>
    </>
  )
}
