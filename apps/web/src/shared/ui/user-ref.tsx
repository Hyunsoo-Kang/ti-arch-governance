import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

export interface UserRefValue {
  id: string
  name: string
  active: boolean
}

export function UserRef({ user, className }: { user: UserRefValue; className?: string }) {
  const t = useTranslations('userRef')
  if (!user.active)
    return (
      <span className={cn('text-muted italic', className)} title={t('inactiveHint')}>
        {t('inactive')}
      </span>
    )
  return <span className={cn('font-bold text-foreground', className)}>{user.name}</span>
}
