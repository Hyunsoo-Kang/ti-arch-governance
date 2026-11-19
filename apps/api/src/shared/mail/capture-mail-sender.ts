import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../prisma/transaction'
import type { MailMessage, MailSender } from './mail-sender.port'

@Injectable()
export class CaptureMailSender implements MailSender {
  constructor(@Inject(Database) private readonly db: Database) {}

  async send(message: MailMessage): Promise<void> {
    await this.db.client.capturedMail.create({ data: message })
  }
}
