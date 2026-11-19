import { Global, Module } from '@nestjs/common'
import { APP_CONFIG } from '../config/config.module'
import type { AppConfig } from '../config/config.schema'
import { Database } from '../prisma/transaction'
import { CaptureMailSender } from './capture-mail-sender'
import { MAIL_SENDER, type MailSender } from './mail-sender.port'
import { ResendMailSender } from './resend-mail-sender'
import { SmtpMailSender } from './smtp-mail-sender'
import { TwilioEmailSender } from './twilio-email-sender'
import { twilioCredentials } from '../sms/sms.module'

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
