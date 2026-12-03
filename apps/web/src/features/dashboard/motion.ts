import type { CSSProperties } from 'react'

/** 등장 애니메이션 지연(`--d`, m-* 클래스가 읽는다) */
export const delayVar = (ms: number): CSSProperties => ({ ['--d' as string]: `${ms}ms` })

export const STEP_MS = { tile: 70, row: 60, queue: 40, dot: 45 } as const
