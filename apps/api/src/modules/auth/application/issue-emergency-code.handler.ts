import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { CODE_HASHER, type CodeHasher } from '../domain/code-hasher.port.js'
import { normalizeEmail } from '../domain/email-domain.js'
import { type CodePurpose, emergencyReset, MAX_ATTEMPTS } from '../domain/verification-code.js'
import {
  VERIFICATION_CODE_REPOSITORY,
  type VerificationCodeRepository,
} from './verification-code.repository.js'

export const SYSTEM_ACTOR_ID = '00000000-0000-0000-0000-000000000000'

export interface EmergencyCode {
  code: string
  expiresAt: Date
  purpose: CodePurpose
}

@Injectable()
export class IssueEmergencyCodeHandler {
  constructor(
    @Inject(VERIFICATION_CODE_REPOSITORY) private readonly codes: VerificationCodeRepository,
    @Inject(CODE_HASHER) private readonly hasher: CodeHasher,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async execute(input: { email: string; issuedBy: string | null }, now = new Date()): Promise<EmergencyCode> {
    const email = normalizeEmail(input.email)
    return this.db.transaction(async () => {
      const rows = await this.codes.findReissuableForEmail(email, now)
      const latest = rows[0]
      if (!latest) throw new DomainError('no-active-challenge', '유효한 요청 없음')
      const targets = rows.filter((r) => r.purpose === latest.purpose)
      const code = this.hasher.generateCode()
      const reset = emergencyReset(now)
      for (const row of targets) {
        await this.codes.reissue(row.id, {
          codeHmac: this.hasher.hashCode(code),
          ...reset,
          issuedBy: input.issuedBy ?? SYSTEM_ACTOR_ID,
        })
      }
      await this.audit.record({
        action: 'auth.code.issued_by_admin',
        targetType: 'email',
        actorEmail: email,
        ...(input.issuedBy ? {} : { actorId: null }),
        after: {
          purpose: latest.purpose,
          channels: targets.map((r) => r.channel),
          by: input.issuedBy ? 'admin' : 'system',
          lockedBefore: targets.some((r) => r.attempts >= MAX_ATTEMPTS),
        },
      })
      return { code, expiresAt: reset.expiresAt, purpose: latest.purpose }
    })
  }
}
