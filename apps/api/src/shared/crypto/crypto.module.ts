import { Global, Module } from '@nestjs/common'
import { APP_CONFIG } from '../config/config.module.js'
import type { AppConfig } from '../config/config.schema.js'
import { PiiCipher } from './pii-cipher.js'

export const PII_CIPHER = Symbol('PII_CIPHER')

@Global()
@Module({
  providers: [
    {
      provide: PII_CIPHER,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new PiiCipher(config.PII_ENCRYPTION_KEY),
    },
  ],
  exports: [PII_CIPHER],
})
export class CryptoModule {}
