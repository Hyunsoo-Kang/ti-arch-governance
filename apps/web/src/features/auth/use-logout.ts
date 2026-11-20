'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { authApi } from './api'

export function useLogout(): () => void {
  const router = useRouter()
  return useCallback(() => {
    void authApi.logout().finally(() => {
      router.replace('/login')
      router.refresh()
    })
  }, [router])
}
