import { defaultFetcher, type Fetcher } from '../http/fetcher.js'
import type { TwilioCredentials } from '../sms/twilio-sms-sender.js'
import type { MailMessage, MailSender } from './mail-sender.port.js'

export function parseAddress(raw: string): { address: string; name?: string } {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(raw)
  if (!match?.[2]) return { address: raw.trim() }
  const name = match[1]?.replace(/^"|"$/g, '')
  return name ? { address: match[2], name } : { address: match[2] }
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function textToHtml(text: string): string {
  const escaped = text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c)
  return `<div style="font-family:sans-serif;font-size:15px;line-height:1.6">${escaped.replace(/\n/g, '<br>')}</div>`
}

export class TwilioEmailSender implements MailSender {
  constructor(
    private readonly credentials: TwilioCredentials,
    private readonly from: string,
    private readonly fetcher: Fetcher = defaultFetcher,
  ) {}

  async send(message: MailMessage): Promise<void> {
    const auth = Buffer.from(`${this.credentials.apiKeySid}:${this.credentials.apiKeySecret}`).toString(
      'base64',
    )
    const response = await this.fetcher('https://comms.twilio.com/v1/Emails', {
      method: 'POST',
      headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: parseAddress(this.from),
        to: [{ address: message.to }],
        content: { subject: message.subject, text: message.text, html: textToHtml(message.text) },
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      const detail = (await response.json().catch(() => ({}))) as { message?: string }
      throw new Error(`메일 발송 실패: Twilio ${response.status} ${detail.message ?? ''}`.trim())
    }
  }
}
