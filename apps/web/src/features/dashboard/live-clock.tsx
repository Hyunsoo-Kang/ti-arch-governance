'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'

const DATE = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})
const TIME = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/**
 * KST 날짜·시각. 서버가 그린 시각으로 시작해(하이드레이션 일치) 30초마다 바뀐다.
 * 화면 읽기 프로그램이 매번 읽지 않도록 살아 있는 영역(role=status)으로 두지 않는다.
 */
export function LiveClock({
  initial,
  zone,
  onHero = false,
}: {
  initial: number
  zone: string
  /** 머리 이미지 위(흰 글자) */
  onHero?: boolean
}) {
  const [now, setNow] = useState(initial)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  const date = new Date(now)
  return (
    <time dateTime={date.toISOString()} className="flex flex-col items-end leading-tight">
      <span className={cn('text-xs font-bold', onHero ? 'text-white/80' : 'text-muted')}>
        {DATE.format(date)}
      </span>
      <span
        className={cn('font-mono text-2xl font-black tabular-nums', onHero ? 'text-white' : 'text-brand')}
      >
        {TIME.format(date)}
        <span
          className={cn(
            'ml-1.5 align-middle text-[11px] font-bold tracking-[0.2em]',
            onHero ? 'text-white/75' : 'text-muted',
          )}
        >
          {zone}
        </span>
      </span>
    </time>
  )
}
