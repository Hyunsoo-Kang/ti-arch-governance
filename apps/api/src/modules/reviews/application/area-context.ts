import { AsyncLocalStorage } from 'node:async_hooks'
import type { ArtifactType } from '../../../shared/authz/index.js'

const marker = new AsyncLocalStorage<ArtifactType>()

/** 영역 모듈을 거친 요청임을 표시한다. 영역 TransitionRule은 표지 없는 커널 직접 전이를 거부한다. */
export function insideArea<T>(type: ArtifactType, fn: () => Promise<T>): Promise<T> {
  return marker.run(type, fn)
}

export function isInsideArea(type: ArtifactType): boolean {
  return marker.getStore() === type
}
