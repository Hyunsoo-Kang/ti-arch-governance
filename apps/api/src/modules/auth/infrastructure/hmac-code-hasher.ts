import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import type { CodeHasher } from '../domain/code-hasher.port.js'

export class HmacCodeHasherCore implements CodeHasher {
  constructor(private readonly pepper: string) {}

  generateCode(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0')
  }

  hashCode(code: string): Uint8Array {
    return new Uint8Array(createHmac('sha256', this.pepper).update(code).digest())
  }

  matches(code: string, expected: Uint8Array): boolean {
    const actual = this.hashCode(code)
    return actual.length === expected.length && timingSafeEqual(actual, expected)
  }

  generateChallenge(): string {
    return randomBytes(32).toString('base64url')
  }

  hashChallenge(challenge: string): Uint8Array {
    return new Uint8Array(createHash('sha256').update(challenge).digest())
  }
}

@Injectable()
export class HmacCodeHasher extends HmacCodeHasherCore {
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super(config.AUTH_CODE_PEPPER)
  }
}
