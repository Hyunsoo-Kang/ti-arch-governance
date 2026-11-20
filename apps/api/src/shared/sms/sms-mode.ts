import type { AppConfig } from '../config/config.schema.js'

export function smsBypassed(config: Pick<AppConfig, 'SMS_DRIVER'>): boolean {
  return config.SMS_DRIVER === 'bypass'
}
