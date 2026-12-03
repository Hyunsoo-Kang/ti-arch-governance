'use client'

import { useEffect, useState } from 'react'

export type Density = 'comfortable' | 'compact'
export const DENSITIES: readonly Density[] = ['comfortable', 'compact']
export const ROW_HEIGHT: Record<Density, number> = { comfortable: 72, compact: 52 }
export const ROW_CLASS: Record<Density, string> = { comfortable: 'h-[72px]', compact: 'h-[52px]' }
const DENSITY_KEY = 'tig.principles.density'

/** 표시 밀도는 이 브라우저에만 기억한다(없거나 막혀 있으면 기본값) */
export function useDensity() {
  const [density, setDensity] = useState<Density>('comfortable')
  useEffect(() => {
    try {
      if (window.localStorage.getItem(DENSITY_KEY) === 'compact') setDensity('compact')
    } catch {
      // 저장소를 못 쓰면 기본 밀도
    }
  }, [])
  const change = (next: Density) => {
    setDensity(next)
    try {
      window.localStorage.setItem(DENSITY_KEY, next)
    } catch {
      // 기억만 못 할 뿐 화면은 바뀐다
    }
  }
  return [density, change] as const
}
