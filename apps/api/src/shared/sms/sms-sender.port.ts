export interface SmsMessage {
  to: string
  text: string
}

export const SMS_SENDER = Symbol('SMS_SENDER')

export interface SmsSender {
  send(message: SmsMessage): Promise<void>
}
