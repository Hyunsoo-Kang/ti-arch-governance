import type { AdrScope } from './adr-body.js'

type Division = Extract<AdrScope, { kind: 'divisions' }>['codes'][number]

const scopes = new Map<string, Division | 'COMMON'>([
  ['전사 공통', 'COMMON'],
  ['COMMON', 'COMMON'],
  ['금융', 'FIN'],
  ['FIN', 'FIN'],
  ['항공', 'AIR'],
  ['AIR', 'AIR'],
  ['물류', 'LOG'],
  ['LOG', 'LOG'],
  ['모빌리티', 'MOB'],
  ['MOB', 'MOB'],
])

/** Converts an Excel scope cell. A null result is reported against the source cell. */
export function parseAdrImportScope(cell: string): AdrScope | null {
  const codes = new Set<Division | 'COMMON'>()
  for (const value of cell.split(',')) {
    const code = scopes.get(value.trim().toUpperCase())
    if (!code) return null
    codes.add(code)
  }
  if (codes.has('COMMON')) return codes.size === 1 ? { kind: 'common' } : null
  return { kind: 'divisions', codes: [...codes].filter((code) => code !== 'COMMON').sort() }
}
