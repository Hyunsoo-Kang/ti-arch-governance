export interface DiffRow {
  key: string
  before: string | null
  after: string | null
  changed: boolean
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null
  return typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : { value }
}

function show(value: unknown): string | null {
  if (value === undefined) return null
  if (value === null) return 'null'
  return typeof value === 'string' ? value : JSON.stringify(value)
}

export function auditDiff(before: unknown, after: unknown): DiffRow[] {
  const b = asRecord(before) ?? {}
  const a = asRecord(after) ?? {}
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])]
  return keys.map((key) => {
    const left = show(b[key])
    const right = show(a[key])
    return { key, before: left, after: right, changed: left !== right }
  })
}
