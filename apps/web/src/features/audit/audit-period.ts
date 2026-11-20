export const PERIODS = ['today', 'week', 'month', 'all'] as const
export type Period = (typeof PERIODS)[number]

export const KINDS = ['all', 'auth', 'role', 'user', 'artifact'] as const
export type Kind = (typeof KINDS)[number]

const DAY = 86_400_000

export function periodStart(period: Period, now = new Date()): string | undefined {
  if (period === 'all') return undefined
  if (period === 'today') {
    const kst = new Date(now.getTime() + 9 * 3_600_000)
    return new Date(
      Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()) - 9 * 3_600_000,
    ).toISOString()
  }
  return new Date(now.getTime() - (period === 'week' ? 7 : 30) * DAY).toISOString()
}

export function actionPrefix(kind: Kind): string | undefined {
  return kind === 'all' ? undefined : `${kind}.`
}
