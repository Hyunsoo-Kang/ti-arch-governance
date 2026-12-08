export type SearchParams = Record<string, string | string[] | undefined>

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export function paramReader(query: SearchParams): (key: string) => string | undefined {
  return (key) => firstParam(query[key])
}

/** 작성 화면에 미리 넣을 제목(쿼리 ?title=). 너무 긴 값은 자른다 */
export const TITLE_PARAM_MAX = 120
export function titleParam(value: string | string[] | undefined): string {
  return (firstParam(value) ?? '').trim().slice(0, TITLE_PARAM_MAX)
}
