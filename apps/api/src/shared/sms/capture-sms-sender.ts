import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../prisma/transaction.js'
import type { SmsMessage, SmsSender } from './sms-sender.port.js'

@Injectable()
export class CaptureSmsSender implements SmsSender {
  constructor(@Inject(Database) private readonly db: Database) {}

  async send(message: SmsMessage): Promise<void> {
    await this.db.client.capturedMail.create({
      data: { channel: 'sms', to: message.to, subject: 'SMS', text: message.text },
    })
  }
}
