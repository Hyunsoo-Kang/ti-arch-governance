'use client'

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { spring, useSpringLoop } from '@/shared/ui/motion/spring'

/** 바닥에서 이만큼 안쪽이면 "따라가는 중"으로 본다 */
const NEAR_PX = 80

/**
 * 흐르는 답을 따라 대화창이 부드럽게 내려간다(스프링 220·28). 내용 높이가 바뀔 때마다(말풍선이 한 줄씩 자랄 때) 바닥을 좇고,
 * 사용자가 위로 올려 읽는 중이면 멈췄다가 다시 바닥 근처로 오면 이어서 따라간다.
 */
/** `active`가 바뀌면(대화 목록 ↔ 대화) 다시 붙는다 */
export function useFollowBottom(
  box: RefObject<HTMLElement | null>,
  content: RefObject<HTMLElement | null>,
  active: boolean,
) {
  const [s] = useState(() => spring(0, 220, 28))
  const [list] = useState(() => [s])
  const follow = useRef(true)
  const writing = useRef(false)
  const render = useCallback(() => {
    const el = box.current
    if (!el) return
    writing.current = true
    el.scrollTop = s.x
  }, [box, s])
  const kick = useSpringLoop(list, render)

  const toBottom = useCallback(
    (instant = false) => {
      const el = box.current
      if (!el) return
      const target = Math.max(0, el.scrollHeight - el.clientHeight)
      if (instant) s.snap(target)
      else {
        // 사용자가 움직인 자리에서 출발한다
        if (Math.abs(s.x - el.scrollTop) > 2) s.snap(el.scrollTop)
        s.to(target)
      }
      kick()
    },
    [box, s, kick],
  )

  useEffect(() => {
    const el = box.current
    const inner = content.current
    if (!active || !el || !inner) return
    follow.current = true
    const onScroll = () => {
      if (writing.current) {
        writing.current = false
        return
      }
      follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < NEAR_PX
    }
    const observer = new ResizeObserver(() => {
      if (follow.current) toBottom()
    })
    el.addEventListener('scroll', onScroll, { passive: true })
    observer.observe(inner)
    toBottom(true)
    return () => {
      el.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [active, box, content, toBottom])

  /** 새 질문을 보내면 다시 따라가기 시작한다 */
  return useCallback(() => {
    follow.current = true
    toBottom()
  }, [toBottom])
}
