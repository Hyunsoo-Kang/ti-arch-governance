import { Inject, Injectable } from '@nestjs/common'
import { USER_ADMIN_REPOSITORY, type UserAdminRepository } from './user-admin.repository.js'

/** 다른 모듈이 관리자에게 할 일을 넘길 때 받는 사람 목록(활성 플랫폼 관리자) */
@Injectable()
export class AdminDirectory {
  constructor(@Inject(USER_ADMIN_REPOSITORY) private readonly users: UserAdminRepository) {}

  activeAdminIds(): Promise<string[]> {
    return this.users.activeAdminIds()
  }
}
