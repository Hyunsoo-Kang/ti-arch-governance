import { Global, Module } from '@nestjs/common'
import { APP_CONFIG } from '../config/config.module'
import type { AppConfig } from '../config/config.schema'
import { Database } from '../prisma/transaction'
import { CaptureSmsSender } from './capture-sms-sender'
import { SMS_SENDER, type SmsSender } from './sms-sender.port'
import { TwilioSmsSender } from './twilio-sms-sender'

export function twilioCredentials(config: AppConfig) {
  return {
    accountSid: config.TWILIO_ACCOUNT_SID ?? '',
    apiKeySid: config.TWILIO_API_KEY_SID ?? '',
    apiKeySecret: config.TWILIO_API_KEY_SECRET ?? '',
  }
}

@Global()
@Module({
  providers: [
    {
      provide: SMS_SENDER,
      inject: [APP_CONFIG, Database],
      useFactory: (config: AppConfig, db: Database): SmsSender =>
        config.SMS_DRIVER === 'twilio'
          ? new TwilioSmsSender({
              ...twilioCredentials(config),
              from: config.TWILIO_SMS_FROM,
              messagingServiceSid: config.TWILIO_MESSAGING_SERVICE_SID,
            })
          : new CaptureSmsSender(db),
    },
  ],
  exports: [SMS_SENDER],
})
export class SmsModule {}
