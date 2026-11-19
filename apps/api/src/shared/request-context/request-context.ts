import { AsyncLocalStorage } from 'node:async_hooks'

export interface RequestContextValue {
  traceId: string
  ip: string | null
  actorId: string | null
}

const storage = new AsyncLocalStorage<RequestContextValue>()

export const requestContext = {
  run<T>(value: RequestContextValue, fn: () => T): T {
    return storage.run(value, fn)
  },
  get(): RequestContextValue | undefined {
    return storage.getStore()
  },
  setActor(actorId: string): void {
    const store = storage.getStore()
    if (store) store.actorId = actorId
  },
}
