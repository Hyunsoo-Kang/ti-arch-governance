import { Inject, Injectable } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client'
import { Database } from '../../../shared/prisma/transaction'
import type {
  NewCode,
  StoredCode,
  VerificationCodeRepository,
} from '../application/verification-code.repository'
import {
  CHALLENGE_TTL_MS,
  type CodePurpose,
  MAX_ATTEMPTS,
  type SendCounts,
} from '../domain/verification-code'

const HOUR_MS = 60 * 60 * 1000
const MINUTE_MS = 60 * 1000

const select = {
  id: true,
  email: true,
  purpose: true,
  codeHmac: true,
  signupPayload: true,
  issuedBy: true,
  expiresAt: true,
  attempts: true,
  consumedAt: true,
  invalidatedAt: true,
} as const

@Injectable()
export class PrismaVerificationCodeRepository implements VerificationCodeRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async countRecentSends(email: string, ip: string | null, now: Date): Promise<SendCounts> {
    const hourAgo = new Date(now.getTime() - HOUR_MS)
    const minuteAgo = new Date(now.getTime() - MINUTE_MS)
    const sentByEmail = { email, issuedBy: null, createdAt: { gt: hourAgo } }
    const [emailLastHour, emailLastMinute, oldestEmail] = await Promise.all([
      this.db.client.verificationCode.count({ where: sentByEmail }),
      this.db.client.verificationCode.count({ where: { ...sentByEmail, createdAt: { gt: minuteAgo } } }),
      this.db.client.verificationCode.findFirst({
        where: sentByEmail,
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
    ])
    if (!ip) {
      return {
        emailLastHour,
        emailLastMinute,
        ipLastHour: 0,
        oldestEmailInHour: oldestEmail?.createdAt ?? null,
        oldestIpInHour: null,
      }
    }
    const sentByIp = { requestIp: ip, issuedBy: null, createdAt: { gt: hourAgo } }
    const [ipLastHour, oldestIp] = await Promise.all([
      this.db.client.verificationCode.count({ where: sentByIp }),
      this.db.client.verificationCode.findFirst({
        where: sentByIp,
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
    ])
    return {
      emailLastHour,
      emailLastMinute,
      ipLastHour,
      oldestEmailInHour: oldestEmail?.createdAt ?? null,
      oldestIpInHour: oldestIp?.createdAt ?? null,
    }
  }

  async invalidateForChallenge(email: string, challengeHash: Uint8Array, now: Date): Promise<void> {
    await this.db.client.verificationCode.updateMany({
      where: { email, challengeHash: new Uint8Array(challengeHash), consumedAt: null, invalidatedAt: null },
      data: { invalidatedAt: now },
    })
  }

  async create(code: NewCode): Promise<void> {
    await this.db.client.verificationCode.create({
      data: {
        ...code,
        codeHmac: new Uint8Array(code.codeHmac),
        challengeHash: new Uint8Array(code.challengeHash),
        signupPayload:
          code.signupPayload === null ? Prisma.DbNull : (code.signupPayload as Prisma.InputJsonValue),
      },
    })
  }

  findLatestForChallenge(
    email: string,
    purpose: CodePurpose,
    challengeHash: Uint8Array,
  ): Promise<StoredCode | null> {
    return this.db.client.verificationCode.findFirst({
      where: { email, purpose, challengeHash: new Uint8Array(challengeHash), invalidatedAt: null },
      orderBy: { createdAt: 'desc' },
      select,
    })
  }

  async incrementAttempts(id: string): Promise<number> {
    const rows = await this.db.client.$queryRaw<{ attempts: number }[]>`
      UPDATE verification_code SET attempts = attempts + 1
      WHERE id = ${id}::uuid AND attempts < ${MAX_ATTEMPTS}
      RETURNING attempts`
    return rows[0]?.attempts ?? MAX_ATTEMPTS
  }

  async consume(id: string, now: Date): Promise<boolean> {
    const result = await this.db.client.verificationCode.updateMany({
      where: {
        id,
        consumedAt: null,
        invalidatedAt: null,
        attempts: { lt: MAX_ATTEMPTS },
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    })
    return result.count === 1
  }

  findReissuableForEmail(email: string, now: Date): Promise<StoredCode[]> {
    return this.db.client.verificationCode.findMany({
      where: {
        email,
        consumedAt: null,
        invalidatedAt: null,
        createdAt: { gt: new Date(now.getTime() - CHALLENGE_TTL_MS) },
      },
      orderBy: { createdAt: 'desc' },
      select,
    })
  }

  async reissue(
    id: string,
    update: { codeHmac: Uint8Array; attempts: number; expiresAt: Date; issuedBy: string },
  ): Promise<void> {
    await this.db.client.verificationCode.update({
      where: { id },
      data: { ...update, codeHmac: new Uint8Array(update.codeHmac) },
    })
  }
}
