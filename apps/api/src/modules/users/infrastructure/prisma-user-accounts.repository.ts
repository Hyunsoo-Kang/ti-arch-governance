import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type {
  AccountSummary,
  NewAccount,
  UserAccountsRepository,
} from '../application/user-accounts.repository.js'

const select = {
  id: true,
  email: true,
  name: true,
  status: true,
  phoneCipher: true,
  phoneLast4: true,
} as const

@Injectable()
export class PrismaUserAccountsRepository implements UserAccountsRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  findByEmail(email: string): Promise<AccountSummary | null> {
    return this.db.client.user.findUnique({ where: { email }, select })
  }

  async teamExists(code: string): Promise<boolean> {
    return (await this.db.client.team.count({ where: { code } })) > 0
  }

  async create(account: NewAccount): Promise<AccountSummary> {
    const team = await this.db.client.team.findUniqueOrThrow({ where: { code: account.teamCode } })
    return this.db.client.user.create({
      data: {
        email: account.email,
        name: account.name,
        jobTitle: account.jobTitle,
        teamId: team.id,
        phoneCipher: new Uint8Array(account.phoneCipher),
        phoneLast4: account.phoneLast4,
      },
      select,
    })
  }

  async grantGlobalRole(userId: string, role: 'admin', grantedBy: string): Promise<void> {
    await this.db.client.roleAssignment.create({ data: { userId, role, grantedBy } })
  }
}
