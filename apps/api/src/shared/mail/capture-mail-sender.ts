import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../prisma/transaction.js'
import type { MailMessage, MailSender } from './mail-sender.port.js'

@Injectable()
export class CaptureMailSender implements MailSender {
  constructor(@Inject(Database) private readonly db: Database) {}

  async send(message: MailMessage): Promise<void> {
    await this.db.client.capturedMail.create({ data: message })
  }
}
