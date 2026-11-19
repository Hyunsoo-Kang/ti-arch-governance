export interface MailMessage {
  to: string
  subject: string
  text: string
}

export const MAIL_SENDER = Symbol('MAIL_SENDER')

export interface MailSender {
  send(message: MailMessage): Promise<void>
}
