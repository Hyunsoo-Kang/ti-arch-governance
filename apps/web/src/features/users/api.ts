'use client'

import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

export type RoleGrant = Schemas['RoleGrantDto']

export const usersApi = {
  grant: (userId: string, body: RoleGrant) =>
    unwrap(api.POST('/api/v1/users/{userId}/roles', { params: { path: { userId } }, body })),
  revoke: (userId: string, assignmentId: string) =>
    unwrap(
      api.DELETE('/api/v1/users/{userId}/roles/{assignmentId}', {
        params: { path: { userId, assignmentId } },
      }),
    ),
  setStatus: (userId: string, status: 'active' | 'inactive') =>
    unwrap(api.PATCH('/api/v1/users/{userId}', { params: { path: { userId } }, body: { status } })),
  issueEmergencyCode: (email: string) =>
    unwrap(api.POST('/api/v1/admin/emergency-codes', { body: { email } })),
}
