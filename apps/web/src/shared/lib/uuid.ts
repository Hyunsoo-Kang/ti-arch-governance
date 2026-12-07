const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 주소 쿼리처럼 무엇이 올지 모르는 값이 UUID 모양인지 */
export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)
