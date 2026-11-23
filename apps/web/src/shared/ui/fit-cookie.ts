/** 표 행 수 기억 쿠키(`tig_fit_{key}=행수:높이`). 서버·클라이언트 공용 */
export const FIT_COOKIE = 'tig_fit_'

export interface Fit {
  limit: number
  height: number | null
}

/** 쿠키 목록에서 표별 기억값을 읽는다(서버 레이아웃에서 호출) */
export function fitsFromCookies(all: { name: string; value: string }[]): Record<string, Fit> {
  const fits: Record<string, Fit> = {}
  for (const { name, value } of all) {
    if (!name.startsWith(FIT_COOKIE)) continue
    const [limit, height] = value.split(':').map(Number)
    if (!limit || limit < 1 || limit > 60) continue
    fits[name.slice(FIT_COOKIE.length)] = { limit, height: height && height > 0 ? height : null }
  }
  return fits
}
