'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Button } from '@/shared/ui/button'
import { authApi } from './api'

export function LogoutButton() {
  const t = useTranslations('auth')
  const router = useRouter()
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        void authApi.logout().finally(() => {
          router.replace('/login')
          router.refresh()
        })
      }}
    >
      {t('logout')}
    </Button>
  )
}
