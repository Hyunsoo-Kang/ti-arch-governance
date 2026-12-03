import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type GlyphView, MorphEngine, type Token } from './morph-engine'
import { isBlank, isDigit, splitGraphemes, ZERO_WIDTH_SPACE } from './text'

/** Reads where each character of `text` sits, from the hidden measure row. */
function measureTokens(measure: HTMLElement, text: string) {
  const chars = splitGraphemes(text)
  const cells = measure.children
  const tokens: Token[] = []
  chars.forEach((char, i) => {
    const cell = cells[i] as HTMLElement | undefined
    if (!cell || isBlank(char)) {
      return
    }
    tokens.push({ char, x: cell.offsetLeft, digit: isDigit(char), slot: 0 })
  })
  let slot = 0
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i]
    if (t?.digit) {
      t.slot = slot++
    }
  }
  return { tokens, width: measure.offsetWidth }
}

export function MorphLayer({ text, reducedRef }: { text: string; reducedRef: RefObject<boolean> }) {
  const chars = splitGraphemes(text)
  const rootRef = useRef<HTMLSpanElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const engineRef = useRef<MorphEngine | null>(null)
  if (!engineRef.current) {
    engineRef.current = new MorphEngine()
  }
  const engine = engineRef.current
  // Server and first client render lay the text out in flow; after mount the
  // glyphs switch to absolutely positioned, physics-driven spans.
  const [live, setLive] = useState(false)
  const [views, setViews] = useState<GlyphView[]>([])

  useLayoutEffect(() => {
    engine.root = rootRef.current
    engine.onChange = () => setViews(engine.views())
    setLive(true)
    return () => engine.stop()
  }, [engine])

  useLayoutEffect(() => {
    const root = rootRef.current
    const measure = measureRef.current
    if (!(live && root && measure)) {
      return
    }
    engine.em = Number.parseFloat(getComputedStyle(root).fontSize) || 16
    engine.reduced = reducedRef.current
    const { tokens, width } = measureTokens(measure, text)
    engine.update(tokens, width)
    setViews(engine.views())
    engine.kick()
  }, [engine, live, text, reducedRef])

  // Fonts loading or the font size changing move the letters: re-place them.
  useEffect(() => {
    const root = rootRef.current
    const measure = measureRef.current
    if (!(live && root && measure)) {
      return
    }
    const observer = new ResizeObserver(() => {
      engine.em = Number.parseFloat(getComputedStyle(root).fontSize) || 16
      const { tokens, width } = measureTokens(measure, text)
      engine.place(tokens, width)
    })
    observer.observe(measure)
    return () => observer.disconnect()
  }, [engine, live, text])

  return (
    <span className="relative inline-block align-baseline" ref={rootRef}>
      <span
        aria-hidden="true"
        className="pointer-events-none invisible absolute top-0 left-0"
        ref={measureRef}
      >
        {chars.map((char, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: characters are positional.
          <span key={i}>{char}</span>
        ))}
      </span>
      {live ? (
        <>
          <span aria-hidden="true" className="inline-block w-0">
            {ZERO_WIDTH_SPACE}
          </span>
          {views.map((view) => (
            <span
              aria-hidden="true"
              className="absolute top-0 left-0 origin-[50%_80%]"
              key={view.id}
              ref={engine.refFor(view.id)}
            >
              {view.char}
            </span>
          ))}
        </>
      ) : (
        <span aria-hidden="true">
          {chars.map((char, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: characters are positional.
            <span key={i}>{char}</span>
          ))}
        </span>
      )}
    </span>
  )
}
