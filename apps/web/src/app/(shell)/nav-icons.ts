import { BookOpenText, House, Landmark, type LucideIcon, ScrollText, Tags, UsersRound } from 'lucide-react'
import type { NavIcon } from './nav-items'

export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  home: House,
  users: UsersRound,
  audit: ScrollText,
  taxonomy: Tags,
  principles: Landmark,
  catalog: BookOpenText,
}
