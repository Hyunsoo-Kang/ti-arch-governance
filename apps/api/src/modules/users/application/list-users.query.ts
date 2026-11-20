import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import {
  USER_ADMIN_REPOSITORY,
  type UserAdminRepository,
  type UserListFilter,
} from './user-admin.repository.js'
import { toUserDetail, type UserDetailView } from './user-view.js'

@Injectable()
export class ListUsersQuery {
  constructor(@Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository) {}

  async execute(
    actor: Subject,
    filter: UserListFilter,
  ): Promise<{ items: UserDetailView[]; total: number; page: number; limit: number }> {
    requireAdmin(actor, 'users.manage')
    const page = await this.users.list(filter)
    return { items: page.items.map(toUserDetail), total: page.total, page: filter.page, limit: filter.limit }
  }
}
