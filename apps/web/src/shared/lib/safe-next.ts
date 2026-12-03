import { firstParam } from './search-params'

export function safeNext(value: string | string[] | undefined): string {
  const next = firstParam(value)
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/'
  return next
}
