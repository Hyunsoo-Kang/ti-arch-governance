import { Global, Module } from '@nestjs/common'
import { APP_CONFIG } from '../config/config.module.js'
import type { AppConfig } from '../config/config.schema.js'
import { Database } from '../prisma/transaction.js'
import { BypassSmsSender } from './bypass-sms-sender.js'
import { CaptureSmsSender } from './capture-sms-sender.js'
import { SMS_SENDER, type SmsSender } from './sms-sender.port.js'
import { TwilioSmsSender } from './twilio-sms-sender.js'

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
          : config.SMS_DRIVER === 'bypass'
            ? new BypassSmsSender()
            : new CaptureSmsSender(db),
    },
  ],
  exports: [SMS_SENDER],
})
export class SmsModule {}
