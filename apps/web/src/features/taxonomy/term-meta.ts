import {
  Activity,
  Blocks,
  BrainCircuit,
  Cloud,
  Container,
  Database,
  type LucideIcon,
  MessagesSquare,
  MonitorSmartphone,
  Network,
  Server,
  ShieldCheck,
  Tag,
  Workflow,
} from 'lucide-react'

const KNOWN: Record<string, { icon: LucideIcon; tone: string }> = {
  cloud: { icon: Cloud, tone: 'bg-sky-500/14 text-sky-500' },
  container: { icon: Container, tone: 'bg-cyan-500/14 text-cyan-500' },
  database: { icon: Database, tone: 'bg-emerald-500/14 text-emerald-500' },
  messaging: { icon: MessagesSquare, tone: 'bg-amber-500/16 text-amber-500' },
  integration: { icon: Workflow, tone: 'bg-violet-500/14 text-violet-500' },
  security: { icon: ShieldCheck, tone: 'bg-rose-500/14 text-rose-500' },
  observability: { icon: Activity, tone: 'bg-teal-500/14 text-teal-500' },
  frontend: { icon: MonitorSmartphone, tone: 'bg-blue-500/14 text-blue-500' },
  ai: { icon: BrainCircuit, tone: 'bg-fuchsia-500/14 text-fuchsia-500' },
  aa: { icon: Blocks, tone: 'bg-blue-500/14 text-blue-500' },
  ta: { icon: Server, tone: 'bg-cyan-500/14 text-cyan-500' },
  da: { icon: Network, tone: 'bg-emerald-500/14 text-emerald-500' },
}

const TONES = [
  'bg-sky-500/14 text-sky-500',
  'bg-emerald-500/14 text-emerald-500',
  'bg-amber-500/16 text-amber-500',
  'bg-violet-500/14 text-violet-500',
  'bg-teal-500/14 text-teal-500',
  'bg-blue-500/14 text-blue-500',
] as const

function hash(value: string): number {
  return Array.from(value).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7)
}

export function termMeta(code: string): { icon: LucideIcon; tone: string } {
  return KNOWN[code] ?? { icon: Tag, tone: TONES[hash(code) % TONES.length] ?? TONES[0] }
}
