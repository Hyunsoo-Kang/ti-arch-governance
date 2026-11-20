'use client'

import { NotificationPopover } from '@/features/inbox/notification-popover'
import { useOverHero } from './topbar-frame'

export function NotificationBell() {
  return <NotificationPopover over={useOverHero()} />
}
