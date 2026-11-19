'use client'

import { useEffect } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'

const DRAFT_PREFIX = 'tig:draft:'
export const EXPIRED_FLAG = 'tig:session-expired'

function storage(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function markSessionExpired(): void {
  storage()?.setItem(EXPIRED_FLAG, '1')
}

export function consumeSessionExpired(): boolean {
  const store = storage()
  const expired = store?.getItem(EXPIRED_FLAG) === '1'
  store?.removeItem(EXPIRED_FLAG)
  return expired
}

export function useFormDraft<T extends FieldValues>(key: string, form: UseFormReturn<T>): void {
  useEffect(() => {
    const store = storage()
    const saved = store?.getItem(DRAFT_PREFIX + key)
    if (saved) {
      try {
        form.reset(JSON.parse(saved) as T)
      } catch {
        store?.removeItem(DRAFT_PREFIX + key)
      }
      store?.removeItem(DRAFT_PREFIX + key)
    }
    const save = () => storage()?.setItem(DRAFT_PREFIX + key, JSON.stringify(form.getValues()))
    window.addEventListener('tig:session-expired', save)
    return () => window.removeEventListener('tig:session-expired', save)
  }, [key, form])
}
