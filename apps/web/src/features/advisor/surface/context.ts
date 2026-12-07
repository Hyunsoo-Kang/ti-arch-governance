'use client'

import { createContext, type ReactNode, useContext } from 'react'
import type { AdviceStage } from '../advice-sections'
import type { ActionContext, ActionName, SurfaceData, SurfaceNode } from './a2ui'

export type SurfaceActionHandler = (name: ActionName, context: ActionContext) => void

export interface SurfaceEnv {
  data: SurfaceData
  /** 결과의 단계(047) — 요약 표지 글자·색 */
  stage: AdviceStage
  /** 미팅 체크리스트를 요청마다 따로 남기려고 */
  requestId: string
  onAction: SurfaceActionHandler
  attachmentName?: (id: string) => string
  /** 자식 그리기(컴포넌트 파일끼리 서로 import하지 않게 렌더러가 넣는다) */
  render: (node: SurfaceNode) => ReactNode
  /** 가장 바깥 Section의 순번(제목 번호·등장 지연) */
  sectionIndex: ReadonlyMap<string, number>
}

export const SurfaceEnvContext = createContext<SurfaceEnv | null>(null)

export function useSurface(): SurfaceEnv {
  const env = useContext(SurfaceEnvContext)
  if (!env) throw new Error('SurfaceRenderer 밖에서 쓸 수 없습니다')
  return env
}

/** 제목 깊이: Section 안에 들어갈 때마다 하나씩 내려간다(h2 → h3 → h4) */
interface Outline {
  level: 2 | 3 | 4
  inSection: boolean
}

export const OutlineContext = createContext<Outline>({ level: 2, inSection: false })

export const useOutline = () => useContext(OutlineContext)
