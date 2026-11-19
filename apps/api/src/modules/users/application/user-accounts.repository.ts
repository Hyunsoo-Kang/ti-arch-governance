import type { DivisionCode } from '../../../shared/authz/index'

export interface AccountSummary {
  id: string
  email: string
  name: string
  status: 'active' | 'inactive'
}

export interface NewAccount {
  email: string
  name: string
  divisionCode: DivisionCode
  department: string
  jobTitle: string
}

export const USER_ACCOUNTS_REPOSITORY = Symbol('USER_ACCOUNTS_REPOSITORY')

export interface UserAccountsRepository {
  findByEmail(email: string): Promise<AccountSummary | null>
  create(account: NewAccount): Promise<AccountSummary>
  grantGlobalRole(userId: string, role: 'admin', grantedBy: string): Promise<void>
}
