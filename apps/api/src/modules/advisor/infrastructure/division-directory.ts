import { Inject, Injectable } from '@nestjs/common'
import { ProjectService } from '../../taxonomy/index.js'
import { DivisionDirectory as Divisions } from '../../users/index.js'

export interface DivisionRow {
  id: string
  code: string
  name: string
}

/**
 * advisor가 쓰는 부문·프로젝트 범위 조회. division 표는 users, project_system 표는 taxonomy 것이므로 그 모듈의
 * 공개 서비스로만 읽는다(표를 직접 읽지 않는다).
 */
@Injectable()
export class DivisionDirectory {
  constructor(
    @Inject(Divisions) private readonly divisions: Divisions,
    @Inject(ProjectService) private readonly projects: ProjectService,
  ) {}

  idOf(code: string): Promise<string | null> {
    return this.divisions.idOf(code)
  }

  /** readable이 null이면 전부 */
  list(readable: readonly string[] | null): Promise<DivisionRow[]> {
    return this.divisions.list(readable)
  }

  codesOf(ids: readonly string[]): Promise<string[]> {
    return this.divisions.codesOf(ids)
  }

  projectSystemIds(projectId: string): Promise<string[]> {
    return this.projects.systemIdsOf(projectId)
  }

  /** 프로젝트 고객사(053). 없으면 null */
  projectClientId(projectId: string): Promise<string | null> {
    return this.projects.clientIdOf(projectId)
  }
}
