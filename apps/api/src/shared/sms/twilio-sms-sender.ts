import { defaultFetcher, type Fetcher } from '../http/fetcher.js'
import type { SmsMessage, SmsSender } from './sms-sender.port.js'

export interface TwilioCredentials {
  accountSid: string
  apiKeySid: string
  apiKeySecret: string
}

export interface TwilioOptions extends TwilioCredentials {
  from?: string | undefined
  messagingServiceSid?: string | undefined
}

export class TwilioSmsSender implements SmsSender {
  constructor(
    private readonly options: TwilioOptions,
    private readonly fetcher: Fetcher = defaultFetcher,
  ) {}

  async send(message: SmsMessage): Promise<void> {
    const body = new URLSearchParams({ To: message.to, Body: message.text })
    if (this.options.messagingServiceSid) body.set('MessagingServiceSid', this.options.messagingServiceSid)
    else if (this.options.from) body.set('From', this.options.from)
    const auth = Buffer.from(`${this.options.apiKeySid}:${this.options.apiKeySecret}`).toString('base64')
    const response = await this.fetcher(
      `https://api.twilio.com/2010-04-01/Accounts/${this.options.accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: { authorization: `Basic ${auth}` },
        body,
        signal: AbortSignal.timeout(10_000),
      },
    )
    if (!response.ok) {
      const detail = (await response.json().catch(() => ({}))) as { code?: number; message?: string }
      throw new Error(
        `문자 발송 실패: Twilio ${response.status} ${detail.code ?? ''} ${detail.message ?? ''}`.trim(),
      )
    }
  }
}
