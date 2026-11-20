import {
  Briefcase,
  Code2,
  DraftingCompass,
  type LucideIcon,
  Rocket,
  ScrollText,
  ShieldCheck,
} from 'lucide-react'

export type RoleKey = 'admin' | 'architect' | 'common_dev' | 'delivery' | 'sales' | 'auditor'

export const ROLE_ORDER: readonly RoleKey[] = [
  'architect',
  'common_dev',
  'delivery',
  'sales',
  'auditor',
  'admin',
]
export const GLOBAL_ROLES: readonly RoleKey[] = ['admin', 'auditor']

export const ROLE_META: Record<RoleKey, { icon: LucideIcon; tile: string }> = {
  architect: { icon: DraftingCompass, tile: 'bg-blue-500/12 text-blue-500' },
  common_dev: { icon: Code2, tile: 'bg-cyan-500/12 text-cyan-500' },
  delivery: { icon: Rocket, tile: 'bg-emerald-500/12 text-emerald-500' },
  sales: { icon: Briefcase, tile: 'bg-amber-500/14 text-amber-500' },
  auditor: { icon: ScrollText, tile: 'bg-slate-500/14 text-slate-500' },
  admin: { icon: ShieldCheck, tile: 'bg-violet-500/14 text-violet-500' },
}
