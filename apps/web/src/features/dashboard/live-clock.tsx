'use client'

import { useEffect, useState } from 'react'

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
export function LiveClock({ initial, zone }: { initial: number; zone: string }) {
  const [now, setNow] = useState(initial)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  const date = new Date(now)
  return (
    <time dateTime={date.toISOString()} className="flex flex-col items-end leading-tight">
      <span className="text-xs font-bold text-muted">{DATE.format(date)}</span>
      <span className="font-mono text-2xl font-black text-brand tabular-nums">
        {TIME.format(date)}
        <span className="ml-1.5 align-middle text-[11px] font-bold tracking-[0.2em] text-muted">{zone}</span>
      </span>
    </time>
  )
}
