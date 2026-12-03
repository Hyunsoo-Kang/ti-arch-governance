import type { ComponentProps, ReactElement } from 'react'

export type EmptyVariant = 'filtered' | 'empty' | 'done' | 'error'

type ArtProps = ComponentProps<'svg'>

const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function Frame({ children, ...props }: ArtProps) {
  return (
    <svg viewBox="0 0 120 96" aria-hidden focusable="false" {...props}>
      {children}
    </svg>
  )
}

function Filtered(props: ArtProps) {
  return (
    <Frame {...props}>
      <rect x="10" y="14" width="76" height="62" rx="10" fill="var(--surface-2)" />
      <g {...LINE} className="text-muted" strokeOpacity={0.55}>
        <rect x="10" y="14" width="76" height="62" rx="10" />
        <path d="M22 32h12M42 32h30M22 46h12M42 46h22M22 60h12M42 60h26" strokeDasharray="2 5" />
      </g>
      <g {...LINE} className="text-link">
        <circle cx="78" cy="52" r="17" fill="var(--background)" />
        <path d="M90.5 64.5 104 78" strokeWidth={4} />
        <path d="M72 46l12 12M84 46 72 58" />
      </g>
    </Frame>
  )
}

function Empty(props: ArtProps) {
  return (
    <Frame {...props}>
      <g {...LINE} className="text-muted" strokeOpacity={0.55}>
        <rect x="36" y="10" width="48" height="30" rx="6" strokeDasharray="3 5" />
        <path d="M46 22h20M46 30h12" strokeDasharray="2 5" />
      </g>
      <path d="M16 54 28 36h64l12 18v22a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8Z" fill="var(--surface-2)" />
      <g {...LINE} className="text-link">
        <path d="M16 54 28 36h64l12 18v22a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8Z" />
        <path d="M16 54h24l4 8h32l4-8h24" />
      </g>
    </Frame>
  )
}

function Done(props: ArtProps) {
  return (
    <Frame {...props}>
      <circle cx="60" cy="50" r="30" fill="var(--surface-2)" />
      <g {...LINE} className="text-link">
        <circle cx="60" cy="50" r="30" />
        <path d="m47 51 9 9 18-19" strokeWidth={3} />
      </g>
      <g {...LINE} className="text-muted" strokeOpacity={0.6}>
        <path d="M18 22v8M14 26h8M100 14v8M96 18h8M104 70v6M101 73h6" />
      </g>
    </Frame>
  )
}

function ErrorArt(props: ArtProps) {
  return (
    <Frame {...props}>
      <rect x="18" y="18" width="84" height="60" rx="10" fill="var(--surface-2)" />
      <g {...LINE} className="text-muted" strokeOpacity={0.55}>
        <rect x="18" y="18" width="84" height="60" rx="10" />
        <path d="M18 32h84" />
      </g>
      <g {...LINE} className="text-st-needs">
        <path d="M60 40 76 68H44Z" fill="var(--background)" />
        <path d="M60 50v8M60 63v.5" strokeWidth={2.5} />
      </g>
    </Frame>
  )
}

export const EMPTY_ART: Record<EmptyVariant, (props: ArtProps) => ReactElement> = {
  filtered: Filtered,
  empty: Empty,
  done: Done,
  error: ErrorArt,
}
