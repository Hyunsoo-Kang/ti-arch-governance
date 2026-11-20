import type { RoleGrant } from '../domain/role-assignment.js'
import type { UserWithView } from './user-view.js'

export interface UserListFilter {
  q?: string | undefined
  unassigned?: boolean | undefined
  status?: 'active' | 'inactive' | undefined
  cursor?: string | undefined
  limit: number
}

export interface ActiveAssignment extends RoleGrant {
  id: string
}

export const USER_ADMIN_REPOSITORY = Symbol('USER_ADMIN_REPOSITORY')

export interface UserAdminRepository {
  list(filter: UserListFilter): Promise<{ items: UserWithView[]; nextCursor: string | null }>
  find(userId: string): Promise<UserWithView | null>
  activeAssignments(userId: string): Promise<ActiveAssignment[]>
  lockActiveAdmins(): Promise<string[]>
  addAssignment(userId: string, grant: RoleGrant, grantedBy: string): Promise<string>
  revokeAssignment(assignmentId: string, revokedBy: string, at: Date): Promise<void>
  setStatus(userId: string, status: 'active' | 'inactive'): Promise<void>
  activeAdminIds(): Promise<string[]>
}
