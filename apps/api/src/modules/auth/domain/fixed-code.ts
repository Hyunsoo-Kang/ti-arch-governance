import type { AppConfig } from '../../../shared/config/config.schema.js'

export function fixedCodeFor(
  config: Pick<AppConfig, 'FIXED_CODE_EMAILS' | 'FIXED_CODE'>,
  email: string,
): string | null {
  return config.FIXED_CODE && config.FIXED_CODE_EMAILS.includes(email) ? config.FIXED_CODE : null
}
