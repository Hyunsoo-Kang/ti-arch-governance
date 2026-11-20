import { createTransport, type Transporter } from 'nodemailer'
import type { MailMessage, MailSender } from './mail-sender.port.js'

export interface SmtpOptions {
  host: string
  port: number
  user: string
  password: string
  from: string
}

export function smtpTransportOptions(options: SmtpOptions) {
  return {
    host: options.host,
    port: options.port,
    secure: options.port === 465,
    requireTLS: options.port !== 465,
    auth: { user: options.user, pass: options.password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  }
}

export class SmtpMailSender implements MailSender {
  private readonly transport: Transporter

  constructor(
    private readonly options: SmtpOptions,
    transport?: Transporter,
  ) {
    this.transport = transport ?? createTransport(smtpTransportOptions(options))
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({
      from: this.options.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    })
  }
}
