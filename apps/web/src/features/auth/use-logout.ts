'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { authApi } from './api'
import { routes } from '@/shared/lib/routes'

export function useLogout(): () => void {
  const router = useRouter()
  return useCallback(() => {
    void authApi.logout().finally(() => {
      router.replace(routes.login())
      router.refresh()
    })
  }, [router])
}
