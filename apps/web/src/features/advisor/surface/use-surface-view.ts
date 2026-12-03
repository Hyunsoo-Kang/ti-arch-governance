'use client'

import { useSyncExternalStore } from 'react'

export const SURFACE_VIEWS = ['ai', 'basic'] as const
export type SurfaceView = (typeof SURFACE_VIEWS)[number]

const KEY = 'advisor.surface.view'
const listeners = new Set<() => void>()
// 저장소를 못 쓰는 브라우저(사생활 모드 등)에서도 이번 화면 안에서는 바뀐 보기를 지킨다
let memory: SurfaceView = 'ai'

function read(): SurfaceView {
  try {
    const stored = window.localStorage.getItem(KEY)
    return stored === 'basic' || stored === 'ai' ? stored : memory
  } catch {
    return memory
  }
}

function write(view: SurfaceView) {
  memory = view
  try {
    window.localStorage.setItem(KEY, view)
  } catch {
    // 저장 실패는 무시(보기 선택은 편의 기능)
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 고른 결과 보기(AI 배치·기본 보기)를 이 브라우저에 기억한다. 서버 렌더는 늘 AI 배치 */
export function useSurfaceView(): [SurfaceView, (view: SurfaceView) => void] {
  const view = useSyncExternalStore(subscribe, read, () => 'ai' as const)
  return [view, write]
}
