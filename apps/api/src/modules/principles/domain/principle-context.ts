import { AsyncLocalStorage } from 'node:async_hooks'

const marker = new AsyncLocalStorage<true>()

export function insidePrinciples<T>(fn: () => Promise<T>): Promise<T> {
  return marker.run(true, fn)
}

export function isInsidePrinciples(): boolean {
  return marker.getStore() === true
}
