import { type RefObject, useEffect, useRef } from 'react'
import { isBlank, isDigit, splitGraphemes } from './text'

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=<>/'
const LOWER = 'abcdefghijklmnopqrstuvwxyz#%&*+=<>/'
const DIGITS = '0123456789'
const SWAP_EVERY = 0.05
const FLASH_FOR = 0.05

function poolFor(char: string) {
  if (isDigit(char)) {
    return DIGITS
  }
  return char.toLowerCase() === char ? LOWER : UPPER
}

const randomFrom = (pool: string) => pool[Math.floor(Math.random() * pool.length)] ?? ''

function writeCell(cell: Element | undefined, char: string) {
  const node = cell?.firstChild
  if (node && node.nodeValue !== char) {
    node.nodeValue = char
  }
}

interface DecodeCell {
  el: HTMLElement
  char: string
  lockAt: number
  swapAt: number
  state: 'scramble' | 'flash' | 'done'
}

function stepCell(cell: DecodeCell, t: number) {
  if (cell.state === 'flash') {
    if (t >= cell.lockAt + FLASH_FOR) {
      cell.el.removeAttribute('data-flash')
      cell.state = 'done'
    }
    return
  }
  if (t >= cell.lockAt) {
    writeCell(cell.el, cell.char)
    cell.el.removeAttribute('data-scramble')
    cell.el.setAttribute('data-flash', '')
    cell.state = 'flash'
    return
  }
  if (t >= cell.swapAt) {
    writeCell(cell.el, randomFrom(poolFor(cell.char)))
    cell.swapAt = t + SWAP_EVERY
  }
}

export function DecodeLayer({
  text,
  running,
  reducedRef,
}: {
  text: string
  running: boolean
  reducedRef: RefObject<boolean>
}) {
  const chars = splitGraphemes(text)
  const hostRef = useRef<HTMLSpanElement>(null)
  /** What the cells settled on last time, so only changed cells scramble. */
  const shownRef = useRef<string[] | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!(host && running)) {
      return
    }
    const next = splitGraphemes(text)
    const previous = shownRef.current
    shownRef.current = next
    const els = Array.from(host.children) as HTMLElement[]
    // A previous run may have left scrambled glyphs behind: reset to the text.
    els.forEach((el, i) => {
      writeCell(el, next[i] ?? '')
      el.removeAttribute('data-scramble')
      el.removeAttribute('data-flash')
    })
    const changed = next
      .map((char, i) => ({ char, i }))
      .filter(({ char, i }) => !isBlank(char) && previous?.[i] !== char)
    if (changed.length === 0) {
      return
    }
    if (reducedRef.current) {
      host.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160,
        easing: 'ease-out',
      })
      return
    }
    const stagger = Math.min(0.05, 0.75 / changed.length)
    const cells: DecodeCell[] = []
    changed.forEach(({ char, i }, rank) => {
      const el = els[i]
      if (el) {
        el.setAttribute('data-scramble', '')
        cells.push({
          el,
          char,
          lockAt: 0.15 + rank * stagger,
          swapAt: 0,
          state: 'scramble',
        })
      }
    })
    // One rAF writes every cell: no React render per tick, no layout shift.
    let raf = 0
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const t = (now - start) / 1000
      for (const cell of cells) {
        stepCell(cell, t)
      }
      raf = cells.every((c) => c.state === 'done') ? 0 : requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      for (const cell of cells) {
        writeCell(cell.el, cell.char)
        cell.el.removeAttribute('data-scramble')
        cell.el.removeAttribute('data-flash')
      }
    }
  }, [text, running, reducedRef])

  return (
    <span aria-hidden="true" className="font-mono" ref={hostRef}>
      {chars.map((char, i) => (
        <span
          className="inline-block w-[1ch] text-center data-flash:text-(--dynamic-text-accent) data-scramble:opacity-45"
          // biome-ignore lint/suspicious/noArrayIndexKey: cells are positional.
          key={i}
        >
          {char}
        </span>
      ))}
    </span>
  )
}
