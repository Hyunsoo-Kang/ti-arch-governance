import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type {
  ActiveAssignment,
  UserAdminRepository,
  UserListFilter,
} from '../application/user-admin.repository.js'
import { type UserWithView, userViewInclude } from '../application/user-view.js'
import type { RoleGrant } from '../domain/role-assignment.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

@Injectable()
export class PrismaUserRepository implements UserAdminRepository {
  constructor(@Inject(Database) private readonly db: Database) {}

  async list(filter: UserListFilter): Promise<{ items: UserWithView[]; nextCursor: string | null }> {
    if (filter.cursor && !UUID.test(filter.cursor)) throw new DomainError('validation', '잘못된 커서')
    const q = filter.q?.trim()
    const where: Prisma.UserWhereInput = {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.unassigned ? { assignments: { none: { revokedAt: null } } } : {}),
      ...(filter.cursor ? { id: { lt: filter.cursor } } : {}),
    }
    const rows = await this.db.client.user.findMany({
      where,
      include: userViewInclude,
      orderBy: { id: 'desc' },
      take: filter.limit + 1,
    })
    const items = rows.slice(0, filter.limit)
    return { items, nextCursor: rows.length > filter.limit ? (items.at(-1)?.id ?? null) : null }
  }

  find(userId: string): Promise<UserWithView | null> {
    if (!UUID.test(userId)) return Promise.resolve(null)
    return this.db.client.user.findUnique({ where: { id: userId }, include: userViewInclude })
  }

  async activeAssignments(userId: string): Promise<ActiveAssignment[]> {
    const rows = await this.db.client.roleAssignment.findMany({
      where: { userId, revokedAt: null },
      include: { division: true },
    })
    return rows.map((r) => ({
      id: r.id,
      role: r.role,
      architectArea: r.architectArea,
      divisionCode: (r.division?.code ?? null) as DivisionCode | null,
    }))
  }

  async lockActiveAdmins(): Promise<string[]> {
    const rows = await this.db.client.$queryRaw<{ user_id: string }[]>`
      SELECT ra.user_id FROM role_assignment ra
      JOIN app_user u ON u.id = ra.user_id
      WHERE ra.role = 'admin' AND ra.revoked_at IS NULL AND u.status = 'active'
      FOR UPDATE OF ra, u`
    return rows.map((r) => r.user_id)
  }

  async activeAdminIds(): Promise<string[]> {
    const rows = await this.db.client.roleAssignment.findMany({
      where: { role: 'admin', revokedAt: null, user: { status: 'active' } },
      select: { userId: true },
      distinct: ['userId'],
    })
    return rows.map((r) => r.userId)
  }

  async addAssignment(userId: string, grant: RoleGrant, grantedBy: string): Promise<string> {
    const division = grant.divisionCode
      ? await this.db.client.division.findUniqueOrThrow({ where: { code: grant.divisionCode } })
      : null
    const row = await this.db.client.roleAssignment.create({
      data: {
        userId,
        role: grant.role,
        architectArea: grant.architectArea,
        divisionId: division?.id ?? null,
        grantedBy,
      },
      select: { id: true },
    })
    return row.id
  }

  async revokeAssignment(assignmentId: string, revokedBy: string, at: Date): Promise<void> {
    await this.db.client.roleAssignment.update({
      where: { id: assignmentId },
      data: { revokedBy, revokedAt: at },
    })
  }

  async setStatus(userId: string, status: 'active' | 'inactive'): Promise<void> {
    await this.db.client.user.update({ where: { id: userId }, data: { status } })
  }
}
