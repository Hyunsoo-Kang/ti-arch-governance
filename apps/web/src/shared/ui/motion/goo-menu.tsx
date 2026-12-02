'use client'

import { Sparkles, X } from 'lucide-react'
import {
  type CSSProperties,
  forwardRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { cn } from '@/shared/lib/cn'
import { bubbleOffsets, type GooCorner, nearestCorner } from './goo-geometry'
import { spring, useSpringLoop } from './spring'

export interface GooMenuItem {
  key: string
  label: string
  icon: ReactNode
  onSelect: () => void
}

export interface GooMenuHandle {
  toast: (message: string) => void
  close: () => void
}

/**
 * 거품 이름표는 버튼에서 멀어지는 쪽에 둔다. 거의 세로로 놓인 거품은 위·아래, 나머지는 좌·우.
 * (모두 한쪽에 두면 맨 위 거품의 이름표가 45° 거품을 덮는다)
 */
function labelSide(o: { x: number; y: number } | undefined): string {
  if (!o) return 'top-1/2 right-full mr-2 -translate-y-1/2'
  if (Math.abs(o.y) > Math.abs(o.x) * 2)
    return o.y < 0 ? 'bottom-full mb-2 left-1/2 -translate-x-1/2' : 'top-full mt-2 left-1/2 -translate-x-1/2'
  return o.x < 0 ? 'top-1/2 right-full mr-2 -translate-y-1/2' : 'top-1/2 left-full ml-2 -translate-y-1/2'
}

const BUTTON = 56
const BUBBLE = 46
const RADIUS = 112
const STAGGER_MS = 45
const TOAST_MS = 2600
const MARGIN = 24
const DRAG_THRESHOLD = 6
const MAX_ITEMS = 4
const TOAST_MAX = 320
/** 거품·알약이 잘리지 않을 만큼 넉넉한 필터 영역(px) */
const GOO_BOX = 720

const OUT = [230, 15] as const
const IN = [520, 34] as const
const RELEASE = [300, 12] as const
const TOAST = [260, 17] as const

const CORNERS: readonly GooCorner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

function readCorner(key: string | undefined): GooCorner {
  if (!key) return 'bottom-right'
  try {
    const value = window.localStorage.getItem(key)
    return CORNERS.find((c) => c === value) ?? 'bottom-right'
  } catch {
    return 'bottom-right'
  }
}

function subscribeStorage(onChange: () => void): () => void {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

function anchorStyle(corner: GooCorner): CSSProperties {
  // 버튼 중심이 기준점이라 반지름만큼 더 들어온다. 노치·홈 막대는 safe-area로 피한다
  const edge = `${MARGIN + BUTTON / 2}px`
  const style: CSSProperties = {}
  if (corner.endsWith('right')) style.right = `calc(${edge} + env(safe-area-inset-right, 0px))`
  else style.left = `calc(${edge} + env(safe-area-inset-left, 0px))`
  if (corner.startsWith('bottom')) style.bottom = `calc(${edge} + env(safe-area-inset-bottom, 0px))`
  else style.top = `calc(${edge} + env(safe-area-inset-top, 0px))`
  return style
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

interface DragState {
  id: number
  startX: number
  startY: number
  anchorX: number
  anchorY: number
  fromX: number
  fromY: number
  moved: boolean
  lastX: number
  lastY: number
  lastT: number
  vx: number
  vy: number
}

/**
 * 화면 모서리에 떠 있는 + 버튼(designbookmark "Goo menu"의 움직임을 새로 구현, ADR-0018).
 * - 열면 거품이 버튼에서 끈적하게 갈라져 나온다(goo-out 230·15, 45ms 시차), 닫으면 goo-in 520·34로 돌아간다.
 * - 끌어서 놓으면 가장 가까운 모서리로 튕겨 간다(goo-release 300·12). 모서리는 storageKey에 기억한다.
 * - toast()는 버튼을 가로 알약으로 늘려 짧은 안내를 2.6초 보여 준다(goo-toast 260·17).
 * 끈적임은 SVG 필터(흐림+알파 대비)라 원 모양만 필터 층에 두고, 아이콘·글자는 같은 좌표의 필터 없는 층에 그린다.
 */
export const GooMenu = forwardRef<
  GooMenuHandle,
  {
    label: string
    items: GooMenuItem[]
    storageKey?: string
    className?: string
  }
>(function GooMenu({ label, items, storageKey, className }, ref) {
  const rawId = useId()
  const filterId = `goo-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const menuId = `${filterId}-menu`
  const list = items.slice(0, MAX_ITEMS)
  const count = list.length

  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const blobRef = useRef<HTMLDivElement>(null)
  const plusRef = useRef<HTMLSpanElement>(null)
  const toastTextRef = useRef<HTMLSpanElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const bubbleRefs = useRef<(HTMLDivElement | null)[]>([])
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const timers = useRef<number[]>([])
  const toastTimers = useRef<number[]>([])
  const drag = useRef<DragState | null>(null)
  const swallowClick = useRef(false)
  const toastTarget = useRef(BUTTON)

  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<GooCorner | null>(null)
  const [toastMsg, setToastMsg] = useState('')
  const [toastSeq, setToastSeq] = useState(0)
  const stored = useSyncExternalStore(
    subscribeStorage,
    () => readCorner(storageKey),
    (): GooCorner => 'bottom-right',
  )
  const corner = picked ?? stored
  const right = corner.endsWith('right')

  const [s] = useState(() => ({
    ox: spring(0, ...RELEASE),
    oy: spring(0, ...RELEASE),
    w: spring(BUTTON, ...TOAST),
    p: Array.from({ length: MAX_ITEMS }, () => spring(0, ...OUT)),
  }))
  const [springs] = useState(() => [s.ox, s.oy, s.w, ...s.p])
  const offsets = useMemo(() => bubbleOffsets(count, RADIUS, corner), [count, corner])

  const render = useCallback(() => {
    const root = rootRef.current
    const blob = blobRef.current
    const button = buttonRef.current
    if (!root || !blob || !button) return
    root.style.transform = `translate(${s.ox.x.toFixed(2)}px, ${s.oy.x.toFixed(2)}px)`
    // 알약은 모서리 쪽 끝을 고정하고 화면 안쪽으로 늘어난다
    const w = Math.max(BUTTON, s.w.x)
    const left = right ? BUTTON / 2 - w : -BUTTON / 2
    const rect = `translate(${left.toFixed(2)}px, ${-BUTTON / 2}px)`
    for (const el of [blob, button]) {
      el.style.width = `${w.toFixed(2)}px`
      el.style.transform = rect
    }
    const t = clamp01((w - BUTTON) / Math.max(1, toastTarget.current - BUTTON))
    if (plusRef.current) plusRef.current.style.opacity = (1 - t).toFixed(3)
    if (toastTextRef.current) toastTextRef.current.style.opacity = (t * t).toFixed(3)
    offsets.forEach((o, i) => {
      const p = s.p[i]?.x ?? 0
      const scale = 0.4 + 0.6 * Math.max(0, p)
      const tf = `translate(${(o.x * p - BUBBLE / 2).toFixed(2)}px, ${(o.y * p - BUBBLE / 2).toFixed(2)}px) scale(${scale.toFixed(3)})`
      const bubble = bubbleRefs.current[i]
      const item = itemRefs.current[i]
      if (bubble) bubble.style.transform = tf
      if (item) {
        item.style.transform = tf
        item.style.opacity = clamp01((p - 0.3) / 0.7).toFixed(3)
      }
    })
  }, [s, offsets, right])
  const kick = useSpringLoop(springs, render)

  // 모서리가 바뀐 커밋에서 바로 그려야 기준점 이동과 오프셋 보정이 한 프레임에 맞물린다
  useLayoutEffect(() => {
    render()
  }, [render])

  const clearTimers = (bag: { current: number[] }) => {
    for (const id of bag.current) window.clearTimeout(id)
    bag.current = []
  }

  const setMenu = useCallback(
    (next: boolean) => {
      clearTimers(timers)
      setOpen(next)
      for (let i = 0; i < count; i += 1) {
        const order = next ? i : count - 1 - i
        const sp = s.p[i]
        if (!sp) continue
        const id = window.setTimeout(() => {
          if (next) sp.tune(...OUT).to(1)
          else sp.tune(...IN).to(0)
          kick()
        }, order * STAGGER_MS)
        timers.current.push(id)
      }
    },
    [count, s, kick],
  )

  const endToast = useCallback(() => {
    clearTimers(toastTimers)
    s.w.tune(...TOAST).to(BUTTON)
    kick()
  }, [s, kick])

  useImperativeHandle(
    ref,
    () => ({
      toast: (message: string) => {
        setMenu(false)
        setToastMsg(message)
        setToastSeq((n) => n + 1)
      },
      close: () => setMenu(false),
    }),
    [setMenu],
  )

  // 글자 폭을 재야 알약 목표 폭이 정해져서 커밋 직후에 시작한다
  useLayoutEffect(() => {
    if (toastSeq === 0) return
    const textWidth = measureRef.current?.offsetWidth ?? 0
    const room = Math.min(TOAST_MAX, window.innerWidth - MARGIN * 2)
    toastTarget.current = Math.max(BUTTON, Math.min(room, textWidth + 40))
    clearTimers(toastTimers)
    s.w.tune(...TOAST).to(toastTarget.current)
    kick()
    toastTimers.current.push(
      window.setTimeout(() => {
        s.w.to(BUTTON)
        kick()
      }, TOAST_MS),
      // 같은 문구가 다시 와도 낭독되도록 비워 둔다
      window.setTimeout(() => setToastMsg(''), TOAST_MS + 700),
    )
  }, [toastSeq, s, kick])

  useEffect(
    () => () => {
      clearTimers(timers)
      clearTimers(toastTimers)
    },
    [],
  )

  useEffect(() => {
    if (!open) return
    itemRefs.current[0]?.focus()
    const outside = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return
      setMenu(false)
    }
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenu(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape)
    }
  }, [open, setMenu])

  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = itemRefs.current.findIndex((el) => el === document.activeElement)
    const move = (to: number) => {
      event.preventDefault()
      itemRefs.current[(to + count) % count]?.focus()
    }
    const targets: Record<string, number> = {
      ArrowDown: at + 1,
      ArrowRight: at + 1,
      ArrowUp: at - 1,
      ArrowLeft: at - 1,
      Tab: at + (event.shiftKey ? -1 : 1),
      Home: 0,
      End: count - 1,
    }
    const to = targets[event.key]
    if (to !== undefined) move(to)
  }

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    swallowClick.current = false
    if (event.button !== 0) return
    const box = rootRef.current?.getBoundingClientRect()
    if (!box) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      anchorX: box.left - s.ox.x,
      anchorY: box.top - s.oy.x,
      fromX: s.ox.x,
      fromY: s.oy.x,
      moved: false,
      lastX: event.clientX,
      lastY: event.clientY,
      lastT: event.timeStamp,
      vx: 0,
      vy: 0,
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const dx = event.clientX - d.startX
    const dy = event.clientY - d.startY
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      d.moved = true
      if (open) setMenu(false)
    }
    const dt = Math.max(1, event.timeStamp - d.lastT) / 1000
    // 놓을 때 던진 속도를 이어받으려고 최근 속도를 부드럽게 따라간다
    d.vx = d.vx * 0.6 + ((event.clientX - d.lastX) / dt) * 0.4
    d.vy = d.vy * 0.6 + ((event.clientY - d.lastY) / dt) * 0.4
    d.lastX = event.clientX
    d.lastY = event.clientY
    d.lastT = event.timeStamp
    s.ox.snap(d.fromX + dx)
    s.oy.snap(d.fromY + dy)
    render()
  }

  const finishDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    drag.current = null
    if (!d.moved) return
    swallowClick.current = true
    const width = window.innerWidth
    const height = window.innerHeight
    const x = d.anchorX + s.ox.x
    const y = d.anchorY + s.oy.x
    const next = nearestCorner(x, y, width, height)
    // 모서리 여백은 좌우·상하 대칭으로 보고 새 기준점을 구한다(놓는 순간 위치가 튀지 않게)
    const mx = corner.endsWith('right') ? width - d.anchorX : d.anchorX
    const my = corner.startsWith('bottom') ? height - d.anchorY : d.anchorY
    const ax = next.endsWith('right') ? width - mx : mx
    const ay = next.startsWith('bottom') ? height - my : my
    s.ox.tune(...RELEASE).to(0)
    s.oy.tune(...RELEASE).to(0)
    s.ox.x = x - ax
    s.oy.x = y - ay
    s.ox.v = d.vx
    s.oy.v = d.vy
    setPicked(next)
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, next)
      } catch {
        // 저장이 막힌 브라우저에서는 이번 방문 동안만 기억한다
      }
    }
    kick()
  }

  const onClick = () => {
    if (swallowClick.current) {
      swallowClick.current = false
      return
    }
    if (s.w.t !== BUTTON) endToast()
    setMenu(!open)
  }

  const select = (item: GooMenuItem) => {
    setMenu(false)
    item.onSelect()
  }

  const initialBubble = `translate(${-BUBBLE / 2}px, ${-BUBBLE / 2}px) scale(0.4)`
  const initialButton = `translate(${-BUTTON / 2}px, ${-BUTTON / 2}px)`

  return (
    <div ref={rootRef} className={cn('fixed z-40 h-0 w-0', className)} style={anchorStyle(corner)}>
      <svg aria-hidden width="0" height="0" className="absolute">
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: GOO_BOX,
          height: GOO_BOX,
          filter: `url(#${filterId}) drop-shadow(0 6px 14px rgb(0 0 0 / 0.22))`,
        }}
      >
        {list.map((item, i) => (
          <div
            key={item.key}
            ref={(el) => {
              bubbleRefs.current[i] = el
            }}
            className="absolute top-1/2 left-1/2 rounded-full bg-[var(--action)] will-change-transform"
            style={{ width: BUBBLE, height: BUBBLE, transform: initialBubble }}
          />
        ))}
        <div
          ref={blobRef}
          className="absolute top-1/2 left-1/2 rounded-full bg-[var(--action)] will-change-transform"
          style={{ width: BUTTON, height: BUTTON, transform: initialButton }}
        />
      </div>

      <div
        id={menuId}
        role="menu"
        aria-label={label}
        inert={!open}
        onKeyDown={onMenuKey}
        className="absolute top-0 left-0"
      >
        {list.map((item, i) => (
          <button
            key={item.key}
            ref={(el) => {
              itemRefs.current[i] = el
            }}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => select(item)}
            className={cn(
              'absolute top-0 left-0 flex cursor-pointer items-center justify-center rounded-full text-white',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]',
              '[&_svg]:size-5',
            )}
            style={{ width: BUBBLE, height: BUBBLE, transform: initialBubble, opacity: 0 }}
          >
            <span aria-hidden className="flex">
              {item.icon}
            </span>
            <span
              className={cn(
                'pointer-events-none absolute rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap',
                'bg-[var(--foreground)] text-[var(--background)] shadow-md transition-opacity duration-200 motion-reduce:transition-none',
                labelSide(offsets[i]),
                open ? 'opacity-100' : 'opacity-0',
              )}
              style={{ transitionDelay: open ? `${i * STAGGER_MS + 120}ms` : '0ms' }}
            >
              {item.label}
            </span>
          </button>
        ))}
      </div>

      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={onClick}
        className={cn(
          'absolute top-0 left-0 cursor-pointer touch-none overflow-hidden rounded-full text-white select-none',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]',
        )}
        style={{ width: BUTTON, height: BUTTON, transform: initialButton }}
      >
        <span
          ref={plusRef}
          aria-hidden
          className={cn('absolute top-0 flex items-center justify-center', right ? 'right-0' : 'left-0')}
          style={{ width: BUTTON, height: BUTTON }}
        >
          {/* 닫힘: AI 반짝임, 열림: 닫기(X). 회전하며 바뀐다 */}
          <Sparkles
            className={cn(
              'absolute size-6 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none',
              open ? 'scale-50 rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100',
            )}
            strokeWidth={2.2}
          />
          <X
            className={cn(
              'absolute size-6 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none',
              open ? 'scale-100 rotate-0 opacity-100' : 'scale-50 -rotate-90 opacity-0',
            )}
            strokeWidth={2.4}
          />
        </span>
        <span
          ref={toastTextRef}
          aria-hidden
          className="absolute inset-0 truncate px-5 text-center text-sm leading-[56px] font-semibold"
          style={{ opacity: 0 }}
        >
          {toastMsg}
        </span>
      </button>

      <span role="status" aria-live="polite" className="sr-only">
        {toastMsg}
      </span>
      <span
        ref={measureRef}
        aria-hidden
        className="invisible absolute top-0 left-0 px-0 text-sm font-semibold whitespace-nowrap"
      >
        {toastMsg}
      </span>
    </div>
  )
})
