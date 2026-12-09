import { type ComponentProps, useId } from 'react'
import { cn } from '@/shared/lib/cn'

export type ControlSize = 'md' | 'sm'

/** 입력 칸 테두리·포커스·오류·잠금 모양. 칸 종류(한 줄·여러 줄·상자)가 모두 이걸 써서 화면마다 달라지지 않게 */
const controlSurface =
  'w-full rounded-lg border bg-background text-foreground transition-colors hover:border-muted aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-60'
const focusRing = 'focus:border-primary focus:ring-3 focus:ring-primary/15 focus:outline-none'

/** md = 화면 폼(48px), sm = 표 줄·도구막대·좁은 편집기(36px, SpringDropdown sm과 같은 높이) */
const lineSize: Record<ControlSize, string> = {
  md: 'h-12 px-4 text-[15px]',
  sm: 'h-9 px-3 text-[13px]',
}
const areaSize: Record<ControlSize, string> = {
  md: 'px-4 py-3 text-[15px] leading-6',
  sm: 'px-3 py-2 text-[13px] leading-6',
}

export function inputClass(uiSize: ControlSize = 'md'): string {
  return cn(controlSurface, lineSize[uiSize], 'placeholder:text-muted', focusRing)
}

export function textareaClass(uiSize: ControlSize = 'md'): string {
  return cn(controlSurface, areaSize[uiSize], 'resize-y placeholder:text-muted', focusRing)
}

/** 아이콘·단추를 품은 칸(검색·달력 등)의 바깥 상자. 안쪽 input은 InputShellInput으로 */
export function inputShellClassOf(uiSize: ControlSize = 'md'): string {
  return cn(
    controlSurface,
    lineSize[uiSize],
    uiSize === 'sm' ? 'gap-2 px-2.5' : 'gap-2.5 px-3',
    'flex items-center focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15',
  )
}
export const inputShellClass = inputShellClassOf('md')
export const inputShellSmClass = inputShellClassOf('sm')

/** uiSize — 네이티브 size 속성과 겹치지 않게 이름을 달리 둔다 */
export function Input({
  className,
  uiSize = 'md',
  ...props
}: ComponentProps<'input'> & { uiSize?: ControlSize }) {
  return <input className={cn(inputClass(uiSize), className)} {...props} />
}

export function Textarea({
  className,
  uiSize = 'md',
  ...props
}: ComponentProps<'textarea'> & { uiSize?: ControlSize }) {
  return <textarea className={cn(textareaClass(uiSize), className)} {...props} />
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
    <div className="grid min-w-0 grid-cols-1 gap-1.5">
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
