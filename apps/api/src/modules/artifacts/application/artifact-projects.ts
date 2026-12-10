import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { parseProjectKey, ProjectService, projectKey } from '../../taxonomy/index.js'
import { checkArtifactProject } from '../domain/artifact-project.js'
import { ArtifactReader } from './artifact-reader.js'

/** 산출물의 프로젝트(007 FR-031, kernel-changes). 권한은 호출자가 확인한다(생성 직후·메타데이터 수정) */
@Injectable()
export class ArtifactProjects {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** `{부문}/{코드}` 또는 null(해제). 바뀌었으면 true */
  async assign(actor: Subject, code: string, key: string | null): Promise<boolean> {
    const { artifact } = await this.reader.visible(actor, code)
    const s = artifact.snapshot
    const current = await this.db.client.artifact.findUniqueOrThrow({
      where: { id: s.id },
      select: { project: { select: { id: true, code: true, division: { select: { code: true } } } } },
    })
    const before = current.project ? projectKey(current.project.division.code, current.project.code) : null
    if (before === key) return false
    let projectId: string | null = null
    if (key !== null) {
      const parsed = parseProjectKey(key)
      const project = parsed ? await this.projects.findByKey(actor, parsed.divisionCode, parsed.code) : null
      if (!project)
        throw new DomainError('validation', '없는 프로젝트', {
          errors: [{ field: 'projectCode', message: '없거나 볼 수 없는 프로젝트입니다' }],
        })
      const clientIds = (
        await this.db.client.artifactClient.findMany({
          where: { artifactId: s.id },
          select: { clientId: true },
        })
      ).map((r) => r.clientId)
      checkArtifactProject(
        s.type,
        s.divisionCodes,
        { divisionCode: project.division, status: project.status, clientId: project.client?.id ?? null },
        clientIds,
      )
      projectId = project.id
    }
    await this.db.client.artifact.update({ where: { id: s.id }, data: { projectId } })
    await this.audit.record({
      action: 'artifact.project_changed',
      targetType: 'artifact',
      targetId: code,
      before: { project: before },
      after: { project: key },
    })
    return true
  }
}
