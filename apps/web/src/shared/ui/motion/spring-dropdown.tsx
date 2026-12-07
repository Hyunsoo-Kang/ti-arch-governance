'use client'

import { Check, ChevronDown } from 'lucide-react'
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { cn } from '@/shared/lib/cn'
import { DropdownMotion } from './dropdown-motion'
import { useSpringLoop } from './spring'

interface DropdownOption<V extends string> {
  value: V
  label: string
  adornment?: ReactNode
}

const ROWS = { md: 48, sm: 36 } as const
/** 선택 목록에 한 번에 보이는 줄 수. 넘치면 스크롤 — 모든 선택 칸이 같은 높이로 열리게 */
export const VISIBLE_ROWS = 5
/** 검색 칸 아래 목록(시스템·기술·태그 등)도 같은 줄 수만 보이게. 한 줄은 py-2 + text-sm(36px), 위아래 여백 8px */
export const LISTBOX_STYLE = { maxHeight: VISIBLE_ROWS * 36 + 8 } as const
const PAD = 6
const MIN_HIGHLIGHT = 16

export function SpringDropdown<V extends string>({
  label,
  options,
  value,
  placeholder,
  error,
  name,
  onChange,
  onBlur,
  disabled = false,
  size = 'md',
  maxRows = VISIBLE_ROWS,
  hideLabel = false,
}: {
  label: string
  options: readonly DropdownOption<V>[]
  value: V | undefined
  placeholder: string
  error?: string | undefined
  name?: string
  onChange: (value: V) => void
  onBlur?: () => void
  disabled?: boolean
  size?: 'md' | 'sm'
  /** 이보다 많으면 메뉴 높이를 이만큼으로 두고 스크롤한다. 기본 VISIBLE_ROWS */
  maxRows?: number
  /** 작은 크기(sm)에서 단추 안 라벨을 숨기고 화면 읽기에만 남긴다(표 안처럼 열 제목이 라벨을 대신할 때) */
  hideLabel?: boolean
}) {
  const ROW = ROWS[size]
  const compact = size === 'sm'
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLUListElement>(null)
  const highlightRef = useRef<HTMLSpanElement>(null)
  const chevronRef = useRef<SVGSVGElement>(null)
  const rowRefs = useRef<(HTMLLIElement | null)[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [rolled, setRolled] = useState(0)
  const typeahead = useRef({ text: '', at: 0 })

  const optionCount = options.length
  const fullHeight = PAD * 2 + ROW * optionCount
  const limited = optionCount > maxRows
  const menuHeight = limited ? PAD * 2 + ROW * maxRows : fullHeight
  const selectedIndex = options.findIndex((o) => o.value === value)
  const selected = options[selectedIndex]

  // 선택지 수가 바뀌어도 같은 묶음을 이어 쓴다 — 불러오는 중에 연 메뉴가 선택지 도착 뒤 접혀 사라지지 않게(033)
  const s = useMemo(() => new DropdownMotion(PAD, ROWS[size]), [size])

  const render = useCallback(() => {
    const menu = menuRef.current
    if (menu) {
      const h = Math.max(0, s.height.x)
      menu.style.height = `${h.toFixed(2)}px`
      menu.style.visibility = h < 1 ? 'hidden' : 'visible'
      menu.style.transform = `scaleX(${(0.92 + 0.08 * Math.min(h / menuHeight, 1.06)).toFixed(4)})`
    }
    if (chevronRef.current)
      chevronRef.current.style.transform = `rotate(${(180 * s.chevron.x).toFixed(2)}deg)`
    if (triggerRef.current) triggerRef.current.style.transform = `scale(${s.press.x.toFixed(4)})`
    s.rows.forEach((row, i) => {
      const el = rowRefs.current[i]
      if (!el) return
      el.style.opacity = Math.min(Math.max(row.x, 0), 1).toFixed(3)
      el.style.transform = `translateY(${((row.x - 1) * 14).toFixed(2)}px)`
    })
    const hl = highlightRef.current
    if (hl) {
      const top = Math.max(PAD, Math.min(s.top.x, s.bottom.x - MIN_HIGHLIGHT))
      const bottom = Math.max(s.bottom.x, top + MIN_HIGHLIGHT)
      hl.style.transform = `translateY(${top.toFixed(2)}px)`
      hl.style.height = `${(bottom - top).toFixed(2)}px`
      hl.style.opacity = Math.min(Math.max(s.glow.x, 0), 1).toFixed(3)
    }
  }, [menuHeight, s])
  const kick = useSpringLoop(() => s.all, render)

  useEffect(() => {
    s.fit(optionCount, menuHeight)
    kick()
  }, [kick, menuHeight, optionCount, s])

  const highlight = useCallback(
    (index: number, snap = false) => {
      if (index < 0 || index >= options.length) return
      const top = PAD + index * ROW
      if (snap || active < 0) {
        s.top.snap(top)
        s.bottom.snap(top + ROW)
      } else {
        const down = index > active
        ;(down ? s.bottom : s.top).tune(620, 36)
        ;(down ? s.top : s.bottom).tune(200, 20)
        s.top.to(top)
        s.bottom.to(top + ROW)
      }
      s.glow.to(1)
      setActive(index)
      rowRefs.current[index]?.scrollIntoView({ block: 'nearest' })
      kick()
    },
    [ROW, active, kick, options.length, s],
  )

  const setMenu = useCallback(
    (next: boolean) => {
      setOpen(next)
      s.toggle(next, menuHeight)
      const count = s.rows.length
      s.rows.forEach((row, i) => {
        window.setTimeout(
          () => {
            row.to(next ? 1 : 0)
            kick()
          },
          // 선택지가 많아도 1초 안에 다 펼쳐지게 순차 지연에 상한을 둔다
          next ? 50 + Math.min(i, 12) * 45 : Math.min(count - 1 - i, 12) * 20,
        )
      })
      if (next) highlight(selectedIndex >= 0 ? selectedIndex : 0, true)
      else {
        s.glow.to(0)
        setActive(-1)
      }
      kick()
    },
    [highlight, kick, menuHeight, s, selectedIndex],
  )

  const choose = useCallback(
    (index: number) => {
      const option = options[index]
      if (!option) return
      if (option.value !== value) {
        onChange(option.value)
        setRolled((n) => n + 1)
      }
      s.press.snap(0.955).to(1)
      kick()
      window.setTimeout(() => setMenu(false), 240)
      triggerRef.current?.focus()
    },
    [kick, onChange, options, s.press, setMenu, value],
  )

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setMenu(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open, setMenu])

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const last = options.length - 1
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault()
        if (!open) setMenu(true)
        else highlight(Math.min(Math.max(active + (event.key === 'ArrowDown' ? 1 : -1), 0), last))
        return
      }
      case 'Home':
      case 'End':
        if (open) {
          event.preventDefault()
          highlight(event.key === 'Home' ? 0 : last)
        }
        return
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (open && active >= 0) choose(active)
        else setMenu(true)
        return
      case 'Escape':
        if (open) {
          event.preventDefault()
          setMenu(false)
        }
        return
      case 'Tab':
        if (open) setMenu(false)
        return
      default:
        if (event.key.length === 1) {
          const now = Date.now()
          const t = typeahead.current
          t.text = now - t.at > 700 ? event.key : t.text + event.key
          t.at = now
          const match = options.findIndex((o) => o.label.startsWith(t.text))
          if (match >= 0) {
            if (!open) setMenu(true)
            highlight(match)
          }
        }
    }
  }

  const labelId = `${id}-label`
  const valueId = `${id}-value`
  const listId = `${id}-list`
  const messageId = `${id}-msg`

  const labelText = compact ? null : (
    <span id={labelId} className="text-sm font-bold text-foreground">
      {label}
    </span>
  )

  return (
    <div className={compact ? 'inline-grid' : 'grid gap-1.5'}>
      {labelText}
      <div ref={rootRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          name={name}
          aria-labelledby={compact ? `${labelId} ${valueId}` : labelId}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? messageId : undefined}
          onClick={() => {
            s.press.snap(0.965).to(1)
            setMenu(!open)
          }}
          onKeyDown={onKeyDown}
          disabled={disabled}
          onBlur={onBlur}
          className={cn(
            'flex items-center overflow-hidden border bg-background text-left transition-[border-color,box-shadow] disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-60',
            compact
              ? 'h-9 gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap hover:border-muted/60'
              : 'h-12 w-full gap-3 rounded-lg px-4 text-[15px]',
            open && 'border-primary ring-3 ring-primary/15',
            error && 'border-danger',
          )}
        >
          {compact ? (
            <span id={labelId} className={hideLabel ? 'sr-only' : 'text-muted'}>
              {label}
            </span>
          ) : null}
          <span
            id={valueId}
            className={cn('relative flex min-w-0 items-center gap-2.5', !compact && 'flex-1')}
          >
            {selected ? (
              <span
                key={rolled}
                className={cn(
                  'flex items-center gap-2.5',
                  compact ? 'font-semibold text-foreground' : 'font-bold',
                  rolled > 0 && 'm-value-roll',
                )}
              >
                {selected.adornment}
                {selected.label}
              </span>
            ) : (
              <span className="text-muted">{placeholder}</span>
            )}
          </span>
          <ChevronDown
            ref={chevronRef}
            aria-hidden
            strokeWidth={compact ? 1.75 : 2}
            className={cn('shrink-0 text-muted', compact ? 'size-3.5' : 'size-5')}
          />
        </button>
        <ul
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          tabIndex={-1}
          onPointerDown={(event) => event.preventDefault()}
          style={{ height: 0, visibility: 'hidden', pointerEvents: open ? 'auto' : 'none' }}
          className={cn(
            'absolute top-[calc(100%+8px)] z-30 origin-top rounded-xl border bg-background shadow-[0_12px_40px_rgb(5_20_105/0.18)]',
            limited ? 'overflow-x-hidden overflow-y-auto overscroll-contain' : 'overflow-hidden',
            compact ? 'left-0 w-max min-w-44' : 'inset-x-0',
          )}
        >
          {compact ? (
            <div aria-hidden className="invisible h-0 overflow-hidden">
              {options.map((option) => (
                <div
                  key={option.value}
                  className="flex gap-3 pr-[46px] pl-[18px] text-[13px] whitespace-nowrap"
                >
                  {option.adornment}
                  {option.label}
                </div>
              ))}
            </div>
          ) : null}
          {limited ? <div aria-hidden style={{ height: fullHeight }} /> : null}
          <span
            ref={highlightRef}
            aria-hidden
            className="pointer-events-none absolute inset-x-1.5 top-0 rounded-lg bg-sky opacity-0"
          />
          {options.map((option, i) => {
            const isSelected = option.value === value
            return (
              <li
                key={option.value}
                ref={(el) => {
                  rowRefs.current[i] = el
                }}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={isSelected}
                onPointerEnter={() => highlight(i)}
                onPointerMove={() => {
                  if (active !== i) highlight(i)
                }}
                onClick={() => choose(i)}
                style={{ top: PAD + i * ROW, height: ROW, opacity: 0 }}
                className={cn(
                  'absolute inset-x-1.5 flex cursor-pointer items-center gap-3 rounded-lg px-3 whitespace-nowrap',
                  compact ? 'text-[13px]' : 'text-[15px] font-medium',
                )}
              >
                {option.adornment}
                <span className="flex-1">{option.label}</span>
                <Check
                  aria-hidden
                  strokeWidth={2.6}
                  className="size-4 text-primary"
                  style={{
                    strokeDasharray: 22,
                    strokeDashoffset: isSelected ? 0 : 22,
                    opacity: isSelected ? 1 : 0,
                    transition: 'stroke-dashoffset 0.32s cubic-bezier(0.34, 1.4, 0.64, 1), opacity 0.12s',
                  }}
                />
              </li>
            )
          })}
        </ul>
      </div>
      {error ? (
        <p id={messageId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
