import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction'
import type {
  AccountSummary,
  NewAccount,
  UserAccountsRepository,
} from '../application/user-accounts.repository'

const select = { id: true, email: true, name: true, status: true } as const

@Injectable()
export class PrismaUserAccountsRepository implements UserAccountsRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  findByEmail(email: string): Promise<AccountSummary | null> {
    return this.db.client.user.findUnique({ where: { email }, select })
  }

  async create(account: NewAccount): Promise<AccountSummary> {
    const division = await this.db.client.division.findUniqueOrThrow({
      where: { code: account.divisionCode },
    })
    return this.db.client.user.create({
      data: {
        email: account.email,
        name: account.name,
        department: account.department,
        jobTitle: account.jobTitle,
        signupDivisionId: division.id,
      },
      select,
    })
  }

  async grantGlobalRole(userId: string, role: 'admin', grantedBy: string): Promise<void> {
    await this.db.client.roleAssignment.create({ data: { userId, role, grantedBy } })
  }
}
