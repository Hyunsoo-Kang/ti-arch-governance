'use client'

const EXPIRED_FLAG = 'tig:session-expired'

function storage(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function consumeSessionExpired(): boolean {
  const store = storage()
  const expired = store?.getItem(EXPIRED_FLAG) === '1'
  store?.removeItem(EXPIRED_FLAG)
  return expired
}
