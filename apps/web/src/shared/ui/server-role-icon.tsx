import type { Schemas } from '@tig/api-client'
import { Boxes, Clock, Cpu, Database, Globe, type LucideIcon, Server } from 'lucide-react'

const ICONS: Record<Schemas['ServerRole'], LucideIcon> = {
  web: Globe,
  was: Server,
  app: Boxes,
  db: Database,
  batch: Clock,
  other: Cpu,
}

/** 045 서버 역할 아이콘 */
export function ServerRoleIcon({ role, className }: { role: Schemas['ServerRole']; className?: string }) {
  const Icon = ICONS[role]
  return <Icon aria-hidden strokeWidth={1.75} className={className} />
}
