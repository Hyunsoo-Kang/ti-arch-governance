'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/shared/lib/cn'

/**
 * 점 구(DotSphere): 점들이 구 위에서 천천히 돌며 숨 쉬다가, 주기적으로 흩어져 짧은 글자(예: 404)를 쓰고 다시 구로 돌아간다.
 * 오류·접근 거부·없는 화면에 쓴다. designbookmark "Thinking sphere"의 움직임을 참고해 새로 구현했다(ADR-0018: 원본 코드 미사용).
 * 스프링 값(강성 72·감쇠 11)은 참고한 움직임과 같게 맞췄다. 색은 currentColor를 따른다. 움직임 줄이기 설정이면 멈춘 구만 그린다.
 */

const DOTS = 900
const STIFFNESS = 72
const DAMPING = 11
const GOLDEN = Math.PI * (3 - Math.sqrt(5))
/** 구 모양 → 글자 → 구 한 바퀴(초) */
const CYCLE = 7.5
const WRITE_FROM = 2.6
const WRITE_UNTIL = 5.4

export function DotSphere({ text, className, label }: { text: string; className?: string; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // 구 위 고른 점(피보나치 나선)과 점마다 다른 흔들림
    const home = Array.from({ length: DOTS }, (_, i) => {
      const y = 1 - (i / (DOTS - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      return { x: Math.cos(GOLDEN * i) * r, y, z: Math.sin(GOLDEN * i) * r, swirl: 0.6 + Math.random() * 0.8 }
    })
    const state = home.map(() => ({ s: 0, v: 0, delay: 0, tx: 0, ty: 0 }))
    let width = 0
    let height = 0
    let writing = false
    let time = 0

    // 글자를 화면 밖 캔버스에 그려 점마다 목표 위치를 고른다
    const layoutText = () => {
      const off = document.createElement('canvas')
      off.width = Math.max(1, Math.round(width))
      off.height = Math.max(1, Math.round(height))
      const o = off.getContext('2d')
      if (!o) return
      const size = Math.round(Math.min(width * 0.34, height * 0.42))
      const family = getComputedStyle(canvas).fontFamily || 'sans-serif'
      o.font = `800 ${size}px ${family}`
      o.textAlign = 'center'
      o.textBaseline = 'middle'
      o.fillStyle = '#fff'
      o.fillText(text, width / 2, height / 2)
      const data = o.getImageData(0, 0, off.width, off.height).data
      let picks: [number, number][] = []
      for (let gap = 2; gap < 8; gap += 0.25) {
        picks = []
        for (let y = 0; y < off.height; y += gap)
          for (let x = 0; x < off.width; x += gap)
            if ((data[((y | 0) * off.width + (x | 0)) * 4 + 3] ?? 0) > 128) picks.push([x, y])
        if (picks.length <= DOTS) break
      }
      if (picks.length === 0) return
      picks.sort(() => Math.random() - 0.5)
      const xs = picks.map((p) => p[0])
      const left = Math.min(...xs)
      const span = Math.max(1, Math.max(...xs) - left)
      state.forEach((d, i) => {
        const [tx, ty] = picks[i % picks.length] ?? [width / 2, height / 2]
        d.tx = tx
        d.ty = ty
        // 왼쪽 글자부터 차례로 쓰도록 출발을 늦춘다
        d.delay = ((tx - left) / span) * 0.8 + Math.random() * 0.15
      })
    }

    const resize = () => {
      const box = canvas.getBoundingClientRect()
      if (!box.width) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      width = box.width
      height = box.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      layoutText()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    let frame = 0
    let last = performance.now()
    let writeStarted = 0
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      time += reduce ? 0 : dt
      const phase = time % CYCLE
      const shouldWrite = !reduce && phase > WRITE_FROM && phase < WRITE_UNTIL
      if (shouldWrite !== writing) {
        writing = shouldWrite
        writeStarted = time
      }

      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = getComputedStyle(canvas).color
      const cx = width / 2
      const cy = height / 2
      const radius = Math.min(width, height) * 0.3
      const yaw = time * 0.35
      const pitch = 0.35
      const breathe = 0.02 * Math.sin(time * 1.6)

      for (let i = 0; i < DOTS; i++) {
        const p = home[i]
        const d = state[i]
        if (!p || !d) continue
        // 구 위치: 겹친 사인 물결로 표면이 출렁인다
        const wave = 0.07 * Math.sin(p.x * 2.4 + time) * Math.sin(p.y * 2.7 - time * 0.8) + breathe
        const r = radius * (1 + wave)
        const x1 = p.x * Math.cos(yaw) - p.z * Math.sin(yaw)
        const z1 = p.x * Math.sin(yaw) + p.z * Math.cos(yaw)
        const y2 = p.y * Math.cos(pitch) - z1 * Math.sin(pitch)
        const z2 = p.y * Math.sin(pitch) + z1 * Math.cos(pitch)
        const depth = (z2 + 1) / 2 // 0 뒤 · 1 앞
        const persp = 1 / (1 - z2 * 0.25)
        const sx = cx + x1 * r * persp
        const sy = cy + y2 * r * persp

        // 글자 쓰기 스프링(강성 72·감쇠 11). 출발 전에는 제자리
        const target = writing ? (time - writeStarted >= d.delay ? 1 : 0) : 0
        for (let step = 0; step < 2; step++) {
          const h = dt / 2
          d.v += (-STIFFNESS * (d.s - target) - DAMPING * d.v) * h
          d.s += d.v * h
        }
        const u = Math.min(1, Math.max(0, d.s))
        // 회전 방향으로 휘었다가 글자에 내려앉는 곡선(이차 베지에), 1을 넘는 만큼 살짝 지나쳤다 돌아온다
        const ox = sx - cx
        const oy = sy - cy
        const len = Math.hypot(ox, oy) || 1
        const mx = (sx + d.tx) / 2 - (oy / len) * 70 * p.swirl
        const my = (sy + d.ty) / 2 + (ox / len) * 70 * p.swirl - 30
        let x = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * mx + u * u * d.tx
        let y = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * my + u * u * d.ty
        if (d.s > 1) {
          x += (d.tx - mx) * (d.s - 1) * 0.6
          y += (d.ty - my) * (d.s - 1) * 0.6
        }

        const sphereAlpha = 0.18 + 0.82 * depth
        const sphereSize = 0.8 + 1.4 * depth
        ctx.globalAlpha = sphereAlpha + (1 - sphereAlpha) * u
        const size = sphereSize + (1.6 - sphereSize) * u
        ctx.beginPath()
        ctx.arc(x, y, size, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (!reduce) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [text])

  return <canvas ref={ref} role="img" aria-label={label} className={cn('block size-full', className)} />
}
