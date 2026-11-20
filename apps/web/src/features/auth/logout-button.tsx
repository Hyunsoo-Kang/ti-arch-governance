'use client'

import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { authApi } from './api'

export function LogoutButton({ className }: { className?: string }) {
  const t = useTranslations('auth')
  const router = useRouter()
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t('logout')}
      title={t('logout')}
      className={cn('rounded-full text-muted hover:text-foreground', className)}
      onClick={() => {
        void authApi.logout().finally(() => {
          router.replace('/login')
          router.refresh()
        })
      }}
    >
      <LogOut aria-hidden className="size-4" />
    </Button>
  )
}
