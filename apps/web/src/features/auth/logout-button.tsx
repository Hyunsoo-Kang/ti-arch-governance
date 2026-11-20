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
      className="border-white/40 bg-transparent whitespace-nowrap text-white hover:bg-white/10"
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
