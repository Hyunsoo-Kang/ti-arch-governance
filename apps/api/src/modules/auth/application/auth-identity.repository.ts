export const AUTH_IDENTITY_REPOSITORY = Symbol('AUTH_IDENTITY_REPOSITORY')

export interface AuthIdentityRepository {
  recordEmailLogin(userId: string, email: string, at: Date): Promise<void>
}
