/**
 * DB의 JSON 열은 쓸 때의 타입을 기억하지 않는다(헌장 설계 원칙 6). 형식 태그(schema)가 있는 저장 본문은 이 함수로만
 * 읽어, 모르는 형식이 들어오면 엉뚱한 화면을 그리지 않고 바로 실패한다. 태그가 바뀌면(advice@2 등) 여기서 변환을 더한다.
 */
export class StoredShapeError extends Error {
  constructor(expected: string, found: unknown) {
    super(`저장된 본문 형식이 ${expected}가 아님: ${typeof found === 'string' ? found : typeof found}`)
    this.name = 'StoredShapeError'
  }
}

export function readTagged<T extends { schema: string }>(value: unknown, schema: T['schema']): T {
  const tag = typeof value === 'object' && value !== null ? (value as { schema?: unknown }).schema : undefined
  if (tag !== schema) throw new StoredShapeError(schema, tag)
  return value as T
}

/** 태그 없는 배열 열(문맥 칩·기술 판정 등): 배열인지까지만 확인한다 */
export function readList<T>(value: unknown, what: string): T[] {
  if (value === null || value === undefined) return []
  if (!Array.isArray(value)) throw new StoredShapeError(`${what} 배열`, value)
  return value as T[]
}
