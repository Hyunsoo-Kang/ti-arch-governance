import { type RefObject, useEffect, useRef, useState } from 'react'

export function useReducedMotionRef() {
  const ref = useRef(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      ref.current = query.matches
    }
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  return ref
}

/** True while the element is on screen and the tab is visible. */
export function useRunning(ref: RefObject<HTMLElement | null>) {
  const [running, setRunning] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) {
      return
    }
    let inView = false
    const sync = () => setRunning(inView && document.visibilityState === 'visible')
    const observer = new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting)
      sync()
    })
    observer.observe(el)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [ref])
  return running
}
