import type { GroundTier } from '../advice-sections'

/** 막대 칸 순서: 사내 기록부터 일반 지식까지(왼쪽이 단단한 근거) */
export const BAR_ORDER: readonly GroundTier[] = ['internal', 'standard', 'reference', 'material', 'general']

/**
 * 관심사 막대의 칸 너비(%). 가장 많이 나온 관심사가 꽉 찬 막대 — 막대 길이로 빈도를, 칸 색으로 근거를 본다
 */
export function barSegments(
  tiers: Record<GroundTier, number>,
  requests: number,
  maxRequests: number,
): { tier: GroundTier; width: number }[] {
  if (requests <= 0 || maxRequests <= 0) return []
  const scale = (100 * requests) / maxRequests / requests
  return BAR_ORDER.filter((t) => tiers[t] > 0).map((tier) => ({ tier, width: tiers[tier] * scale }))
}

/** 초안 제목 제안: 관심사 이름으로 시작하는 짧은 제목(작성 화면에서 고친다) */
export const draftTitle = (concern: string, kind: 'principle' | 'adr'): string =>
  kind === 'principle' ? `${concern} 기준` : `${concern} 방식 결정`
