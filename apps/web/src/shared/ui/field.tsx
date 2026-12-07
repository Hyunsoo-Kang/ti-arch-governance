import { type ComponentProps, useId } from 'react'
import { cn } from '@/shared/lib/cn'

/** 입력 칸 한 줄의 모양(높이·테두리·글자 크기). 칸을 새로 만들 때는 이 값을 쓴다 — 칸마다 크기가 달라지지 않게 */
const controlBox =
  'h-12 w-full rounded-lg border bg-background text-[15px] text-foreground transition-colors hover:border-muted aria-[invalid=true]:border-danger'

const control = cn(
  controlBox,
  'px-4 placeholder:text-muted focus:border-primary focus:ring-3 focus:ring-primary/15 focus:outline-none',
)

/** 아이콘·단추를 품은 칸(검색·달력 등)의 바깥 상자. 안쪽 input은 InputShellInput으로 */
export const inputShellClass = cn(
  controlBox,
  'flex items-center gap-2.5 px-3 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15',
)

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(control, className)} {...props} />
}

export function InputShellInput({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn('h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted', className)}
      {...props}
    />
  )
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string | undefined
  hint?: string
  children: (props: {
    id: string
    'aria-invalid': boolean
    'aria-describedby': string | undefined
  }) => React.ReactNode
}) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-foreground">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function Alert({ tone = 'info', children }: { tone?: 'info' | 'error'; children: React.ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-lg border px-4 py-3 text-sm',
        tone === 'error'
          ? 'border-danger/30 bg-danger/5 text-danger'
          : 'border-border bg-sky text-foreground',
      )}
    >
      {children}
    </div>
  )
}
