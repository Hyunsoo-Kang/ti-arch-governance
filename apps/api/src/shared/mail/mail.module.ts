import { Global, Module } from '@nestjs/common'
import { APP_CONFIG } from '../config/config.module.js'
import type { AppConfig } from '../config/config.schema.js'
import { Database } from '../prisma/transaction.js'
import { CaptureMailSender } from './capture-mail-sender.js'
import { MAIL_SENDER, type MailSender } from './mail-sender.port.js'
import { ResendMailSender } from './resend-mail-sender.js'
import { SmtpMailSender } from './smtp-mail-sender.js'
import { TwilioEmailSender } from './twilio-email-sender.js'
import { twilioCredentials } from '../sms/sms.module.js'

@Global()
@Module({
  providers: [
    {
      provide: MAIL_SENDER,
      inject: [APP_CONFIG, Database],
      useFactory: (config: AppConfig, db: Database): MailSender => {
        switch (config.MAIL_DRIVER) {
          case 'twilio':
            return new TwilioEmailSender(twilioCredentials(config), config.MAIL_FROM)
          case 'smtp':
            return new SmtpMailSender({
              host: config.SMTP_HOST,
              port: config.SMTP_PORT,
              user: config.SMTP_USER ?? '',
              password: config.SMTP_PASSWORD ?? '',
              from: config.MAIL_FROM,
            })
          case 'resend':
            return new ResendMailSender(config.RESEND_API_KEY ?? '', config.MAIL_FROM)
          case 'capture':
            return new CaptureMailSender(db)
        }
      },
    },
  ],
  exports: [MAIL_SENDER],
})
export class MailModule {}
