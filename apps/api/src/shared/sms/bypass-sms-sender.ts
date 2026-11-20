import type { SmsSender } from './sms-sender.port.js'

export class BypassSmsSender implements SmsSender {
  async send(): Promise<void> {}
}
