export const PROVIDERS = ['anthropic', 'google'] as const
export type Provider = (typeof PROVIDERS)[number]
