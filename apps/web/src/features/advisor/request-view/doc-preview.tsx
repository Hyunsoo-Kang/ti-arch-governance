'use client'

import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import type { AdviceStage } from '../advice-sections'
import { STAGE_META } from '../stage-badge'

type Block = 'lines' | 'checks' | 'columns' | 'table' | 'dots'

/** 단계마다 만들어질 문서의 뼈대 — 결과 화면 구역 순서와 같다(047) */
const OUTLINE: Record<AdviceStage, readonly { key: string; block: Block }[]> = {
  presales: [
    { key: 'summary', block: 'lines' },
    { key: 'questions', block: 'checks' },
    { key: 'directions', block: 'columns' },
    { key: 'current', block: 'dots' },
    { key: 'assumptions', block: 'dots' },
  ],
  rfp: [
    { key: 'conclusion', block: 'lines' },
    { key: 'technologies', block: 'table' },
    { key: 'evidence', block: 'dots' },
    { key: 'risks', block: 'dots' },
    { key: 'gaps', block: 'checks' },
  ],
  proposal: [
    { key: 'summary', block: 'lines' },
    { key: 'sections', block: 'columns' },
    { key: 'matrix', block: 'table' },
    { key: 'findings', block: 'checks' },
  ],
}

// 뼈대 막대 길이·판정 색(글이 아닌 모양 값)
const CHECK_WIDTHS = ['w-4/5', 'w-3/5', 'w-2/3'] as const
const DOT_WIDTHS = ['w-3/4', 'w-1/2'] as const
/** 기술 판정 줄: 권장·피함·단계 색(tone 없음) */
const TABLE_ROWS: readonly { w: string; tone?: string }[] = [
  { w: 'w-1/2', tone: 'bg-st-accepted/50' },
  { w: 'w-2/5', tone: 'bg-danger/50' },
  { w: 'w-3/5' },
]

const delay = (i: number) => ({ '--d': `${i * 90}ms` }) as CSSProperties

function Bar({ w, className }: { w: string; className?: string }) {
  return <span className={cn('block h-1.5 rounded-full bg-border', w, className)} />
}

function Skeleton({ block, fill }: { block: Block; fill: string }) {
  switch (block) {
    case 'lines':
      return (
        <div className="flex flex-col gap-1.5">
          <Bar w="w-full" />
          <Bar w="w-4/5" />
        </div>
      )
    case 'checks':
      return (
        <div className="flex flex-col gap-1.5">
          {CHECK_WIDTHS.map((w) => (
            <span key={w} className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-[3px] border-[1.5px] border-muted/60" />
              <Bar w={w} />
            </span>
          ))}
        </div>
      )
    case 'columns':
      return (
        <div className="grid grid-cols-3 divide-x divide-border rounded-md border">
          {['A', 'B', 'C'].map((l) => (
            <span key={l} className="flex flex-col gap-1 p-1.5">
              <span className="font-mono text-[9px] leading-none font-black text-st-needs">{l}</span>
              <Bar w="w-full" />
              <Bar w="w-2/3" className="bg-st-accepted/40" />
              <Bar w="w-1/2" className="bg-danger/40" />
            </span>
          ))}
        </div>
      )
    case 'table':
      return (
        <div className="flex flex-col divide-y divide-border rounded-md border">
          {TABLE_ROWS.map(({ w, tone }) => (
            <span key={w} className="flex items-center gap-2 px-1.5 py-1">
              <Bar w={w} />
              <span className={cn('ml-auto h-1.5 w-6 shrink-0 rounded-full', tone ?? fill)} />
            </span>
          ))}
        </div>
      )
    case 'dots':
      return (
        <div className="flex flex-col gap-1.5">
          {DOT_WIDTHS.map((w) => (
            <span key={w} className="flex items-center gap-2">
              <span className="size-1.5 shrink-0 rounded-full bg-muted/50" />
              <Bar w={w} />
            </span>
          ))}
        </div>
      )
  }
}

/**
 * 조사 중 옆에 "이렇게 나옵니다": 사전영업은 미팅 브리프, RFP는 권고서 뼈대를 그린다(047).
 * 진행 중에는 뼈대가 천천히 숨 쉬어 아직 채우는 중임을 보인다
 */
export function DocPreview({ stage, active }: { stage: AdviceStage; active: boolean }) {
  const t = useTranslations('advisor.preview')
  const meta = STAGE_META[stage]
  return (
    <section
      aria-labelledby="doc-preview-title"
      className="flex flex-col gap-4 rounded-2xl bg-surface p-5 shadow-card"
    >
      <div>
        <p className={cn('text-[11px] font-black tracking-[0.2em]', meta.text)}>{t(`eyebrow.${stage}`)}</p>
        <h2 id="doc-preview-title" className="mt-1 text-base font-black text-brand">
          {t(`title.${stage}`)}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">{t(`lead.${stage}`)}</p>
      </div>
      <ol
        className={cn(
          'flex flex-col gap-4 rounded-xl bg-background p-4',
          active && 'animate-pulse motion-reduce:animate-none [animation-duration:2.4s]',
        )}
      >
        {OUTLINE[stage].map(({ key, block }, i) => (
          <li key={key} style={delay(i)} className="m-rise flex flex-col gap-2">
            <p className="flex items-baseline gap-2 text-xs font-black text-foreground">
              <span className={cn('font-mono text-[10px]', meta.text)}>{String(i + 1).padStart(2, '0')}</span>
              {t(`sections.${stage}.${key}`)}
            </p>
            <Skeleton block={block} fill={meta.fill} />
          </li>
        ))}
      </ol>
    </section>
  )
}
