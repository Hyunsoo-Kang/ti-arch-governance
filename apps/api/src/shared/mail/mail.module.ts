import { Global, Module } from '@nestjs/common'
import { APP_CONFIG } from '../config/config.module'
import type { AppConfig } from '../config/config.schema'
import { Database } from '../prisma/transaction'
import { CaptureMailSender } from './capture-mail-sender'
import { MAIL_SENDER, type MailSender } from './mail-sender.port'
import { ResendMailSender } from './resend-mail-sender'

@Global()
@Module({
  providers: [
    {
      provide: MAIL_SENDER,
      inject: [APP_CONFIG, Database],
      useFactory: (config: AppConfig, db: Database): MailSender =>
        config.MAIL_DRIVER === 'resend'
          ? new ResendMailSender(config.RESEND_API_KEY ?? '', config.MAIL_FROM)
          : new CaptureMailSender(db),
    },
  ],
  exports: [MAIL_SENDER],
})
export class MailModule {}
