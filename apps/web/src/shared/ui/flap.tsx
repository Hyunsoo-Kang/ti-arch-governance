import { cn } from '@/shared/lib/cn'

export function FlapText({
  text,
  tone = 'ink',
  size = 'md',
}: {
  text: string
  tone?: 'ink' | 'dim' | 'white'
  size?: 'sm' | 'md'
}) {
  return (
    <span className="inline-flex gap-[3px]">
      <span className="sr-only">{text}</span>
      {Array.from(text, (char, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            'relative grid place-items-center rounded-[4px] bg-flap font-mono font-bold leading-none',
            'after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-flap-line',
            size === 'md' ? 'h-9 w-7 text-lg' : 'h-7 w-5 text-sm',
            tone === 'ink' && 'text-flap-ink',
            tone === 'dim' && 'text-flap-dim',
            tone === 'white' && 'text-white',
          )}
        >
          {char === ' ' ? '' : char}
        </span>
      ))}
    </span>
  )
}
