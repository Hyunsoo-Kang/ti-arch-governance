import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

export function Step({
  n,
  title,
  hint,
  done,
  active,
  last,
  children,
}: {
  n: number
  title: string
  hint: string
  done: boolean
  active: boolean
  last?: boolean
  children: ReactNode
}) {
  return (
    <li className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4">
      {last ? null : (
        <span
          aria-hidden
          className="absolute top-11 bottom-0 left-[19px] w-0.5 overflow-hidden rounded-full bg-surface-2"
        >
          <span
            className={cn(
              'block h-full w-full origin-top bg-primary transition-transform duration-700 ease-out motion-reduce:transition-none',
              done ? 'scale-y-100' : 'scale-y-0',
            )}
          />
        </span>
      )}
      <span
        aria-hidden
        className={cn(
          'relative z-10 grid size-10 place-items-center rounded-full text-sm font-black transition-all duration-500',
          done
            ? 'bg-primary text-white shadow-card'
            : active
              ? 'bg-background text-brand ring-2 ring-primary'
              : 'bg-surface-2 text-muted',
        )}
      >
        {active && !done ? (
          <span className="absolute inset-0 rounded-full ring-2 ring-primary/40 motion-safe:animate-ping" />
        ) : null}
        {done ? <Check className="size-5 animate-in zoom-in-50" strokeWidth={3} /> : n}
      </span>
      <fieldset
        disabled={!active && !done}
        className={cn(
          'mb-6 min-w-0 rounded-2xl border bg-surface p-5 transition-all duration-500',
          active && !done ? 'border-primary/40 shadow-card' : '',
          !active && !done && 'opacity-55',
        )}
      >
        <legend className="sr-only">{title}</legend>
        <p aria-hidden className="text-[15px] font-black text-brand">
          {title}
        </p>
        <p className="mt-0.5 mb-4 text-xs text-muted">{hint}</p>
        {children}
      </fieldset>
    </li>
  )
}
