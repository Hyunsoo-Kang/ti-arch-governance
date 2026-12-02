'use client'

import { ArrowUp, FileText } from 'lucide-react'
import { type DragEvent, type ReactNode, useCallback, useId, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { spring, useSpringLoop } from './spring'

/**
 * 파일이 다가오면 깨어나는 올리기 상자(designbookmark "File drop"의 움직임을 새로 구현, ADR-0018).
 * - 끌어 온 파일 칩: 강성 140·감쇠 18로 커서를 느긋하게 따라오고, 가로 속도만큼 기운다(최대 14°).
 * - 채움: 상자 안에 들어오면 아래에서 차오른다(강성 200·감쇠 22), 화살표는 위아래로 흔들린다.
 * - 놓으면 칩이 가운데로 빨려 들어가 사라지고 상자가 한 번 튄다(강성 520·감쇠 12).
 * 누르면 파일 고르기 창이 열린다. 꾸밈은 모두 aria-hidden이고 실제 입력은 숨긴 file input이다.
 */
export function FileDrop({
  title,
  children,
  accept,
  multiple = true,
  disabled = false,
  onFiles,
  className,
}: {
  title: string
  children?: ReactNode
  accept?: string
  multiple?: boolean
  disabled?: boolean
  onFiles: (files: File[]) => void
  className?: string
}) {
  const inputId = useId()
  const zoneRef = useRef<HTMLLabelElement>(null)
  const fillRef = useRef<HTMLSpanElement>(null)
  const chipRef = useRef<HTMLSpanElement>(null)
  const depth = useRef(0)
  const [hot, setHot] = useState(false)
  const [count, setCount] = useState(1)
  const [s] = useState(() => ({
    x: spring(0, 140, 18),
    y: spring(0, 140, 18),
    chip: spring(0, 260, 20),
    fill: spring(0, 200, 22),
    pop: spring(1, 520, 12),
  }))
  const [list] = useState(() => [s.x, s.y, s.chip, s.fill, s.pop])

  const render = useCallback(() => {
    const zone = zoneRef.current
    const fill = fillRef.current
    const chip = chipRef.current
    if (!zone || !fill || !chip) return
    zone.style.transform = `scale(${s.pop.x.toFixed(4)})`
    fill.style.transform = `scaleY(${Math.max(0, s.fill.x).toFixed(4)})`
    const lean = Math.max(-14, Math.min(14, s.x.v * 0.03))
    chip.style.transform = `translate(${s.x.x.toFixed(1)}px, ${s.y.x.toFixed(1)}px) translate(-50%, -50%) rotate(${lean.toFixed(2)}deg) scale(${Math.max(0, s.chip.x).toFixed(3)})`
  }, [s])
  const kick = useSpringLoop(list, render)

  const point = (event: DragEvent) => {
    const box = zoneRef.current?.getBoundingClientRect()
    return box ? { x: event.clientX - box.left, y: event.clientY - box.top } : { x: 0, y: 0 }
  }

  const enter = (event: DragEvent) => {
    event.preventDefault()
    if (disabled) return
    depth.current += 1
    if (depth.current > 1) return
    const p = point(event)
    s.x.snap(p.x)
    s.y.snap(p.y)
    s.chip.to(1)
    s.fill.to(1)
    setCount(Math.max(1, event.dataTransfer.items.length))
    setHot(true)
    kick()
  }
  const over = (event: DragEvent) => {
    event.preventDefault()
    if (disabled) return
    const p = point(event)
    s.x.to(p.x)
    s.y.to(p.y)
    kick()
  }
  const leave = () => {
    depth.current = Math.max(0, depth.current - 1)
    if (depth.current > 0) return
    s.chip.to(0)
    s.fill.to(0)
    setHot(false)
    kick()
  }
  const drop = (event: DragEvent) => {
    event.preventDefault()
    depth.current = 0
    setHot(false)
    if (disabled) return
    const box = zoneRef.current?.getBoundingClientRect()
    if (box) {
      s.x.to(box.width / 2)
      s.y.to(box.height / 2)
    }
    s.chip.to(0)
    s.fill.to(0)
    s.pop.x = 0.965
    s.pop.v = 0
    kick()
    onFiles([...event.dataTransfer.files])
  }

  return (
    <label
      ref={zoneRef}
      htmlFor={inputId}
      onDragEnter={enter}
      onDragOver={over}
      onDragLeave={leave}
      onDrop={drop}
      className={cn(
        'group relative flex cursor-pointer flex-col items-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed px-6 py-8 text-center will-change-transform',
        'transition-colors duration-300',
        hot ? 'border-primary' : 'hover:border-primary/60',
        'has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[var(--primary)]',
        disabled && 'pointer-events-none opacity-50',
        className,
      )}
    >
      <span
        ref={fillRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 origin-bottom bg-[linear-gradient(to_top,color-mix(in_srgb,var(--primary)_16%,transparent),color-mix(in_srgb,var(--primary)_4%,transparent))]"
        style={{ transform: 'scaleY(0)' }}
      />
      <span
        aria-hidden
        className={cn(
          'relative grid size-12 place-items-center rounded-full border bg-background text-primary shadow-sm transition-transform duration-300',
          hot ? 'scale-110' : 'group-hover:-translate-y-0.5',
        )}
      >
        <ArrowUp className={cn('size-5', hot && 'm-bob')} />
      </span>
      <span className="relative text-sm font-bold text-foreground">{title}</span>
      {children ? (
        <span className="relative flex flex-col gap-0.5 text-xs text-muted">{children}</span>
      ) : null}
      <span
        ref={chipRef}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 z-10 inline-flex items-center gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground shadow-lg will-change-transform"
        style={{ transform: 'scale(0)' }}
      >
        <FileText className="size-3.5 text-primary" />
        {count > 1 ? `× ${count}` : null}
      </span>
      <input
        id={inputId}
        type="file"
        multiple={multiple}
        accept={accept}
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          if (event.target.files) onFiles([...event.target.files])
          event.target.value = ''
        }}
      />
    </label>
  )
}
