const SENSITIVE_KEYS = new Set([
  'token',
  'tokenHash',
  'code',
  'codeHmac',
  'challenge',
  'challengeHash',
  'cookie',
])

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export function sanitize(value: unknown): JsonValue {
  if (value === null || value === undefined) return null
  if (Array.isArray(value)) return value.map(sanitize)
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') {
    const result: Record<string, JsonValue> = {}
    for (const [key, item] of Object.entries(value)) {
      if (!SENSITIVE_KEYS.has(key) && item !== undefined) result[key] = sanitize(item)
    }
    return result
  }
  if (typeof value === 'bigint') return value.toString()
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  return null
}
