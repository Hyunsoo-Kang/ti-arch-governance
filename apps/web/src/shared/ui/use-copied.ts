'use client'

import { useEffect, useState } from 'react'

const COPIED_MS = 1500

/** 클립보드에 쓰고, 잠깐 동안 무엇(`key`, 기본은 복사한 글)을 복사했는지 돌려준다 */
export function useCopied(): [string | null, (text: string, key?: string) => void] {
  const [copied, setCopied] = useState<string | null>(null)
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(null), COPIED_MS)
    return () => window.clearTimeout(id)
  }, [copied])
  const copy = (text: string, key = text) => {
    void navigator.clipboard.writeText(text).then(() => setCopied(key))
  }
  return [copied, copy]
}
