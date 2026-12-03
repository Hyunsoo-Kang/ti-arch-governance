import { Check } from 'lucide-react'
import { cn } from '@/shared/lib/cn'

export function AnswerProgress({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total === 0 ? 100 : Math.round((done / total) * 100)
  const complete = total > 0 && done >= total
  return (
    <div className="flex min-w-48 flex-1 items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done}/${total}`}
        className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
      >
        <span
          className={cn(
            'absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none',
            complete ? 'bg-st-accepted' : 'bg-primary',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-muted tabular-nums">
        {complete ? (
          <Check aria-hidden className="m-check-pop size-3.5 text-st-accepted" strokeWidth={3} />
        ) : null}
        {label} {done}/{total}
      </span>
    </div>
  )
}
