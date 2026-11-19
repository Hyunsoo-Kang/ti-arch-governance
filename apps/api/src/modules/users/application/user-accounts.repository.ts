export interface AccountSummary {
  id: string
  email: string
  name: string
  status: 'active' | 'inactive'
  phoneCipher: Uint8Array
  phoneLast4: string
}

export interface NewAccount {
  email: string
  name: string
  teamCode: string
  jobTitle: string | null
  phoneCipher: Uint8Array
  phoneLast4: string
}

export const USER_ACCOUNTS_REPOSITORY = Symbol('USER_ACCOUNTS_REPOSITORY')

export interface UserAccountsRepository {
  findByEmail(email: string): Promise<AccountSummary | null>
  teamExists(code: string): Promise<boolean>
  create(account: NewAccount): Promise<AccountSummary>
  grantGlobalRole(userId: string, role: 'admin', grantedBy: string): Promise<void>
}
