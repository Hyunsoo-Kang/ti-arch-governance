'use client'

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/shared/lib/cn'

const SPRING = 'cubic-bezier(0.34, 1.25, 0.64, 1)'
const CLOSE_MS = 220

interface Anchor {
  top: number
  right: number
  width: number
  height: number
}

export function MorphPanel({
  open,
  onClose,
  anchorRef,
  width,
  label,
  dim = false,
  radius = 24,
  className,
  onKeyDown,
  children,
}: {
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  width: number
  label: string
  dim?: boolean
  radius?: number
  className?: string
  onKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void
  children: ReactNode
}) {
  const [anchor, setAnchor] = useState<Anchor | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [height, setHeight] = useState(0)
  const contentRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)

  useLayoutEffect(() => {
    if (open) {
      const rect = anchorRef.current?.getBoundingClientRect()
      if (!rect) return
      setAnchor({
        top: rect.top,
        right: window.innerWidth - rect.right,
        width: rect.width,
        height: rect.height,
      })
      wasOpen.current = true
      const id = window.requestAnimationFrame(() => setExpanded(true))
      return () => window.cancelAnimationFrame(id)
    }
    if (!wasOpen.current) return
    wasOpen.current = false
    setExpanded(false)
    const id = window.setTimeout(() => {
      setAnchor(null)
      anchorRef.current?.focus()
    }, CLOSE_MS)
    return () => window.clearTimeout(id)
  }, [anchorRef, open])

  useEffect(() => {
    const el = contentRef.current
    if (!el) return
    const measure = () => setHeight(el.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [anchor])

  useEffect(() => {
    if (!expanded) return
    const panel = panelRef.current
    if (panel && !panel.contains(document.activeElement)) {
      const target = panel.querySelector<HTMLElement>('input') ?? panel
      target.focus()
    }
  }, [expanded])

  const keydown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      onKeyDown?.(event)
    },
    [onClose, onKeyDown],
  )

  if (!anchor) return null
  const panelWidth = Math.min(width, window.innerWidth - 32)

  return createPortal(
    <>
      <div
        aria-hidden
        onMouseDown={onClose}
        className={cn(
          'fixed inset-0 z-40 transition-opacity duration-300',
          dim && 'bg-scrim/25 backdrop-blur-[2px]',
          expanded ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={keydown}
        className={cn(
          'fixed z-50 overflow-hidden border bg-background shadow-[0_30px_80px_-20px_rgb(5_20_105/0.45)] focus:outline-none',
          className,
        )}
        style={{
          top: anchor.top,
          right: anchor.right,
          width: expanded ? panelWidth : anchor.width,
          height: expanded && height > 0 ? height : anchor.height,
          borderRadius: expanded ? radius : anchor.height / 2,
          transition: `width 420ms ${SPRING}, height 420ms ${SPRING}, border-radius 300ms ease`,
        }}
      >
        <div
          ref={contentRef}
          className="transition-opacity duration-200"
          style={{ width: panelWidth, opacity: expanded ? 1 : 0, transitionDelay: expanded ? '90ms' : '0ms' }}
        >
          {children}
        </div>
      </div>
    </>,
    document.body,
  )
}
