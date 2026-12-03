'use client'

import { useState, useSyncExternalStore } from 'react'
import type { GooCorner } from './goo-geometry'

const CORNERS: readonly GooCorner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

function readCorner(key: string | undefined): GooCorner {
  if (!key) return 'bottom-right'
  try {
    const value = window.localStorage.getItem(key)
    return CORNERS.find((c) => c === value) ?? 'bottom-right'
  } catch {
    return 'bottom-right'
  }
}

function subscribeStorage(onChange: () => void): () => void {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

/** 끌어 놓은 모서리를 storageKey에 기억한다. 서버 렌더는 기본 모서리로 그린다 */
export function useStoredCorner(storageKey: string | undefined) {
  const [picked, setPicked] = useState<GooCorner | null>(null)
  const stored = useSyncExternalStore(
    subscribeStorage,
    () => readCorner(storageKey),
    (): GooCorner => 'bottom-right',
  )
  const pick = (next: GooCorner) => {
    setPicked(next)
    if (!storageKey) return
    try {
      window.localStorage.setItem(storageKey, next)
    } catch {
      // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다
    }
  }
  return [picked ?? stored, pick] as const
}
