import { clamp01 } from '../spring'

export type Phase = 'rest' | 'travel' | 'drop' | 'fall' | 'roll' | 'fade'

export interface Glyph {
  id: number
  char: string
  digit: boolean
  /** Digit position counted from the right, so prices roll like counters. */
  slot: number
  el: HTMLSpanElement | null
  phase: Phase
  leaving: boolean
  delay: number
  x: number
  vx: number
  tx: number
  x0: number
  arc: number
  y: number
  vy: number
  ty: number
  r: number
  vr: number
  tr: number
  sq: number
  vsq: number
  o: number
}

export interface Token {
  char: string
  x: number
  digit: boolean
  slot: number
}

export interface GlyphView {
  id: number
  char: string
}

const STEP = 1 / 120
const damping = (k: number, zeta: number) => 2 * zeta * Math.sqrt(k)
const TRAVEL_K = 140
const TRAVEL_C = damping(TRAVEL_K, 0.8)
const LIFT_K = 300
const LIFT_C = damping(LIFT_K, 0.9)
const ROLL_K = 200
const ROLL_C = damping(ROLL_K, 0.86)
const SQUASH_K = 1400
const SQUASH_C = damping(SQUASH_K, 0.6)
const TILT_K = 140
const TILT_C = damping(TILT_K, 0.7)
const WIDTH_K = 220
const WIDTH_C = damping(WIDTH_K, 1)
/** Distances below are in em, so the motion scales with the font. */
const GRAVITY = 32
const DROP = 0.7
const FALL_FADE = 0.9
const ROLL = 0.75
const LAND_SQUASH = -0.16
const ENTER_STAGGER = 0.035
/** Long strings share this much stagger, so the last letter isn't late. */
const MAX_ENTER_SPREAD = 0.45
const FADE_RATE = 7

function paint(g: Glyph) {
  if (!g.el) {
    return
  }
  const sy = 1 + g.sq
  const sx = 1 - g.sq * 0.6
  g.el.style.transform = `translate3d(${g.x.toFixed(2)}px, ${g.y.toFixed(2)}px, 0) rotate(${g.r.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`
  g.el.style.opacity = g.o.toFixed(3)
}

function stepSquash(g: Glyph, h: number) {
  if (g.sq === 0 && g.vsq === 0) {
    return
  }
  g.vsq += (-SQUASH_K * g.sq - SQUASH_C * g.vsq) * h
  g.sq += g.vsq * h
  if (Math.abs(g.sq) < 0.001 && Math.abs(g.vsq) < 0.01) {
    g.sq = 0
    g.vsq = 0
  }
}

function stepTravel(g: Glyph, h: number) {
  // Lift along a shallow arc that peaks halfway, so crossing letters pass
  // over and under each other instead of through.
  const span = Math.abs(g.tx - g.x0)
  const p = span < 0.5 ? 1 : clamp01(1 - Math.abs(g.tx - g.x) / span)
  g.ty = g.arc * 4 * p * (1 - p)
  g.vx += (-TRAVEL_K * (g.x - g.tx) - TRAVEL_C * g.vx) * h
  g.x += g.vx * h
  g.vy += (-LIFT_K * (g.y - g.ty) - LIFT_C * g.vy) * h
  g.y += g.vy * h
  g.o = Math.min(1, g.o + FADE_RATE * h)
}

function stepDrop(g: Glyph, h: number, em: number) {
  g.vy += GRAVITY * em * h
  g.y += g.vy * h
  if (g.y >= 0) {
    // Landing: one squash, then the spring takes it back.
    g.y = 0
    g.vy = 0
    g.sq = LAND_SQUASH
    g.phase = 'rest'
  }
  g.o = clamp01(1 + g.y / (DROP * em))
}

function stepFall(g: Glyph, h: number, em: number) {
  g.vy += GRAVITY * em * h
  g.y += g.vy * h
  g.x += g.vx * h
  g.vr += (-TILT_K * (g.r - g.tr) - TILT_C * g.vr) * h
  g.r += g.vr * h
  g.o = Math.min(g.o, clamp01(1 - g.y / (FALL_FADE * em)))
}

function stepRoll(g: Glyph, h: number, em: number) {
  g.vy += (-ROLL_K * (g.y - g.ty) - ROLL_C * g.vy) * h
  g.y += g.vy * h
  g.o = clamp01(1 - Math.abs(g.y) / (ROLL * em))
}

function stepFade(g: Glyph, h: number) {
  g.o = clamp01(g.o + (g.leaving ? -FADE_RATE : FADE_RATE) * h)
}

function stepGlyph(g: Glyph, h: number, em: number) {
  switch (g.phase) {
    case 'travel':
      stepTravel(g, h)
      break
    case 'drop':
      stepDrop(g, h, em)
      break
    case 'fall':
      stepFall(g, h, em)
      break
    case 'roll':
      stepRoll(g, h, em)
      break
    case 'fade':
      stepFade(g, h)
      break
    default:
      break
  }
  stepSquash(g, h)
}

const isGone = (g: Glyph) => g.leaving && g.o <= 0.002

/** Moves a glyph into rest once it has arrived. Returns true while moving. */
function settle(g: Glyph): boolean {
  if (g.leaving) {
    return !isGone(g)
  }
  const arrived =
    Math.abs(g.x - g.tx) < 0.05 && Math.abs(g.vx) < 0.5 && Math.abs(g.y) < 0.05 && Math.abs(g.vy) < 0.5
  const done =
    (g.phase === 'travel' && arrived) || (g.phase === 'roll' && arrived) || (g.phase === 'fade' && g.o >= 1)
  if (done) {
    g.x = g.tx
    g.y = 0
    g.vx = 0
    g.vy = 0
    g.o = 1
    g.phase = 'rest'
  }
  return g.phase !== 'rest' || g.sq !== 0
}

/** Direction digits roll: 1 when the number grew (old goes up, new comes up). */
function rollDirection(previous: Glyph[], tokens: Token[]) {
  const before = Number(
    previous
      .filter((g) => g.digit)
      .map((g) => g.char)
      .join(''),
  )
  const after = Number(
    tokens
      .filter((t) => t.digit)
      .map((t) => t.char)
      .join(''),
  )
  return after < before ? -1 : 1
}

/** Squeezes the entering stagger so a long string doesn't trickle in. */
function capStagger(glyphs: Glyph[], entering: number) {
  const spread = entering * ENTER_STAGGER
  if (spread <= MAX_ENTER_SPREAD) {
    return
  }
  for (const g of glyphs) {
    g.delay *= MAX_ENTER_SPREAD / spread
  }
}

export class MorphEngine {
  glyphs: Glyph[] = []
  /** The glyphs that spell the current text, in order. */
  order: Glyph[] = []
  root: HTMLSpanElement | null = null
  onChange: (() => void) | null = null
  reduced = false
  started = false
  em = 16
  w = 0
  vw = 0
  tw = 0
  private nextId = 0
  private raf = 0
  private last = 0
  private readonly refs = new Map<number, (el: HTMLSpanElement | null) => void>()

  views(): GlyphView[] {
    return this.glyphs.map((g) => ({ id: g.id, char: g.char }))
  }

  refFor(id: number) {
    let ref = this.refs.get(id)
    if (!ref) {
      ref = (el: HTMLSpanElement | null) => {
        const glyph = this.glyphs.find((g) => g.id === id)
        if (glyph) {
          glyph.el = el
          paint(glyph)
        }
      }
      this.refs.set(id, ref)
    }
    return ref
  }

  private create(t: Token): Glyph {
    const glyph: Glyph = {
      id: this.nextId++,
      char: t.char,
      digit: t.digit,
      slot: t.slot,
      el: null,
      phase: 'rest',
      leaving: false,
      delay: 0,
      x: t.x,
      vx: 0,
      tx: t.x,
      x0: t.x,
      arc: 0,
      y: 0,
      vy: 0,
      ty: 0,
      r: 0,
      vr: 0,
      tr: 0,
      sq: 0,
      vsq: 0,
      o: 1,
    }
    this.glyphs.push(glyph)
    return glyph
  }

  private move(g: Glyph, t: Token, instant: boolean) {
    g.slot = t.slot
    g.tx = t.x
    if (instant) {
      g.x = t.x
      g.y = 0
      g.vx = 0
      g.vy = 0
      g.phase = g.o < 1 ? 'fade' : 'rest'
      return
    }
    if (g.phase === 'rest' && Math.abs(t.x - g.x) < 0.5) {
      g.x = t.x
      return
    }
    // Redirects keep the current position and velocity: no restart.
    g.x0 = g.x
    g.delay = 0
    const distance = t.x - g.x
    g.arc = -Math.sign(distance) * Math.min(0.22 * this.em, Math.abs(distance) * 0.14)
    g.phase = 'travel'
  }

  private enter(g: Glyph, dir: number, instant: boolean, index: number) {
    g.o = 0
    if (instant) {
      g.phase = 'fade'
      return
    }
    if (g.digit) {
      g.y = dir * ROLL * this.em
      g.ty = 0
      g.phase = 'roll'
      return
    }
    g.y = -DROP * this.em
    g.phase = 'drop'
    g.delay = index * ENTER_STAGGER
  }

  private leave(g: Glyph, dir: number, instant: boolean) {
    g.leaving = true
    g.delay = 0
    if (instant) {
      g.phase = 'fade'
      return
    }
    if (g.digit) {
      g.phase = 'roll'
      g.ty = -dir * ROLL * 1.2 * this.em
      return
    }
    // Tip toward the side it sits on, 5-15°, and drift that way a little.
    const side = g.x + this.em * 0.3 < this.tw / 2 ? -1 : 1
    g.tr = side * (5 + ((g.id * 7) % 11))
    g.vx = side * 0.4 * this.em
    g.vy = Math.max(g.vy, 0)
    g.phase = 'fall'
  }

  /** Re-places the current text after a resize or a font load. */
  place(tokens: Token[], width: number) {
    if (tokens.length !== this.order.length) {
      return
    }
    tokens.forEach((t, i) => {
      const g = this.order[i]
      if (g) {
        g.tx = t.x
        if (g.phase === 'rest') {
          g.x = t.x
          paint(g)
        }
      }
    })
    this.tw = width
    if (!this.raf) {
      this.w = width
      this.paintWidth()
    }
  }

  update(tokens: Token[], width: number) {
    if (!this.started) {
      // First paint: put everything in place, no animation.
      this.started = true
      this.order = tokens.map((t) => this.create(t))
      this.w = width
      this.tw = width
      this.paintWidth()
      return
    }
    const instant = this.reduced
    const letters = new Map<string, Glyph[]>()
    const slots = new Map<number, Glyph>()
    for (const g of this.order) {
      if (g.digit) {
        slots.set(g.slot, g)
      } else {
        letters.set(g.char, [...(letters.get(g.char) ?? []), g])
      }
    }
    const dir = rollDirection(this.order, tokens)
    const next: Glyph[] = []
    let entering = 0
    for (const t of tokens) {
      let old: Glyph | undefined
      if (t.digit) {
        old = slots.get(t.slot)
        slots.delete(t.slot)
      } else {
        old = letters.get(t.char)?.shift()
      }
      if (old && old.char === t.char) {
        this.move(old, t, instant)
        next.push(old)
        continue
      }
      if (old) {
        this.leave(old, dir, instant)
      }
      const g = this.create(t)
      this.enter(g, dir, instant, entering++)
      next.push(g)
    }
    capStagger(next, entering)
    for (const list of letters.values()) {
      for (const g of list) {
        this.leave(g, dir, instant)
      }
    }
    for (const g of slots.values()) {
      this.leave(g, dir, instant)
    }
    this.order = next
    this.tw = width
    if (instant) {
      this.w = width
      this.vw = 0
      this.paintWidth()
    }
  }

  private paintWidth() {
    if (this.root) {
      this.root.style.width = `${this.w.toFixed(2)}px`
    }
  }

  private stepWidth(dt: number) {
    if (Math.abs(this.w - this.tw) < 0.1 && Math.abs(this.vw) < 0.1) {
      if (this.w !== this.tw) {
        this.w = this.tw
        this.vw = 0
        this.paintWidth()
      }
      return false
    }
    let t = dt
    while (t > 1e-6) {
      const h = Math.min(STEP, t)
      this.vw += (-WIDTH_K * (this.w - this.tw) - WIDTH_C * this.vw) * h
      this.w += this.vw * h
      t -= h
    }
    this.paintWidth()
    return true
  }

  private stepAll(dt: number) {
    let moving = false
    for (const g of this.glyphs) {
      if (g.delay > 0) {
        g.delay -= dt
        moving = true
        continue
      }
      let t = dt
      while (t > 1e-6) {
        const h = Math.min(STEP, t)
        stepGlyph(g, h, this.em)
        t -= h
      }
      if (settle(g)) {
        moving = true
      }
      paint(g)
    }
    return moving
  }

  private readonly tick = (now: number) => {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60
    this.last = now
    const moving = this.stepAll(dt)
    const resizing = this.stepWidth(dt)
    if (this.glyphs.some(isGone)) {
      for (const g of this.glyphs) {
        if (isGone(g)) {
          this.refs.delete(g.id)
        }
      }
      this.glyphs = this.glyphs.filter((g) => !isGone(g))
      this.onChange?.()
    }
    // Sleep once everything has settled.
    this.raf = moving || resizing ? requestAnimationFrame(this.tick) : 0
  }

  kick() {
    if (!this.raf) {
      this.last = 0
      this.raf = requestAnimationFrame(this.tick)
    }
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }
}
