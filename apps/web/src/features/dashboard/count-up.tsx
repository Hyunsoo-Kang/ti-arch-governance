'use client'

import { useEffect, useState } from 'react'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'

/** 처음 그릴 때 0에서 값까지 자리마다 굴러 올라간다(화면 읽기에는 값 그대로) */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setShown(value))
    return () => window.cancelAnimationFrame(id)
  }, [value])
  return <RollingNumber value={shown} />
}
