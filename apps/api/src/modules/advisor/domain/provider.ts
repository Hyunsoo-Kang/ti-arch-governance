export const PROVIDERS = ['anthropic', 'google'] as const
export type Provider = (typeof PROVIDERS)[number]

export const isProvider = (value: string): value is Provider =>
  (PROVIDERS as readonly string[]).includes(value)
