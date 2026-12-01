'use client'

import { useEffect, useRef, useState } from 'react'
import { type Spring, spring, useSpringLoop } from './spring'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

/** 자리 하나: 0~9 세로 띠를 스프링(강성 260·감쇠 22)으로 굴린다 */
function RollingDigit({ digit }: { digit: number }) {
  const stripRef = useRef<HTMLSpanElement>(null)
  const [s] = useState<Spring>(() => spring(digit, 260, 22))
  const [list] = useState(() => [s])
  const kick = useSpringLoop(list, () => {
    if (stripRef.current) stripRef.current.style.transform = `translateY(${(-s.x).toFixed(4)}em)`
  })
  useEffect(() => {
    s.to(digit)
    kick()
  }, [digit, s, kick])
  return (
    <span className="inline-block h-[1em] overflow-hidden leading-none">
      <span
        ref={stripRef}
        className="block will-change-transform"
        style={{ transform: `translateY(${-digit}em)` }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1em]">
            {d}
          </span>
        ))}
      </span>
    </span>
  )
}

/**
 * 숫자가 자리마다 굴러 바뀐다(designbookmark "Checkbox list"의 완료 수 움직임을 새로 구현, ADR-0018).
 * 보이는 숫자는 aria-hidden이고 화면 낭독기에는 값 그대로 읽힌다.
 */
export function RollingNumber({ value }: { value: number }) {
  const digits = String(Math.max(0, Math.trunc(value)))
    .split('')
    .map(Number)
  return (
    <span className="inline-flex tabular-nums">
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex">
        {digits.map((d, i) => (
          // 오른쪽 자리부터 같은 키를 써서 자릿수가 늘어도 일의 자리는 이어서 굴러간다
          <RollingDigit key={digits.length - i} digit={d} />
        ))}
      </span>
    </span>
  )
}
