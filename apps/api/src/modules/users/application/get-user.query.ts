import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { USER_ADMIN_REPOSITORY, type UserAdminRepository } from './user-admin.repository.js'
import { toUserDetail, type UserDetailView } from './user-view.js'

@Injectable()
export class GetUserQuery {
  constructor(@Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository) {}

  async execute(actor: Subject, userId: string): Promise<UserDetailView> {
    requireAdmin(actor, 'users.manage')
    const user = await this.users.find(userId)
    if (!user) throw new DomainError('not-found', '사용자 없음')
    return toUserDetail(user)
  }
}
