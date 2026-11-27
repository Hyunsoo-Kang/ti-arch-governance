import {
  BookOpenText,
  ClipboardCheck,
  ListChecks,
  GitBranch,
  History,
  House,
  Landmark,
  LayoutGrid,
  Layers,
  type LucideIcon,
  ScrollText,
  Tags,
  UsersRound,
} from 'lucide-react'
import type { NavIcon } from './nav-items'

export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  home: House,
  users: UsersRound,
  audit: ScrollText,
  taxonomy: Tags,
  principles: Landmark,
  catalog: BookOpenText,
  baselines: Layers,
  radar: LayoutGrid,
  adrs: GitBranch,
  timeline: History,
  reviews: ClipboardCheck,
  gates: ListChecks,
}
