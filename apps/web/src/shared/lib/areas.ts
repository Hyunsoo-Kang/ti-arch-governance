export const AREAS = ['AA', 'TA', 'DA'] as const
export type Area = (typeof AREAS)[number]
