import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ArtifactReader, isEditableVersion } from '../../artifacts/index.js'
import { checkBody } from '../domain/cmp-body.js'
import {
  AssessmentRepository,
  type AssessmentRow,
  type SystemRow,
} from '../infrastructure/prisma-assessment.repository.js'
import { TemplateRepository, type TemplateVersionRow } from '../infrastructure/prisma-template.repository.js'

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
export type AssessmentVersionState = Loaded['versions'][number]
export type EditableAssessment = Awaited<ReturnType<AssessmentLoader['editable']>>

@Injectable()
export class AssessmentLoader {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
  ) {}

  async loadLatest(actor: Subject, code: string) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'CMP') throw new DomainError('not-found', '평가 없음')
    return { artifact, versions }
  }

  async load(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.loadLatest(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return { artifact, version }
  }

  async requireRow(artifactId: string): Promise<AssessmentRow> {
    const row = await this.store.get(artifactId)
    if (!row) throw new DomainError('not-found', '평가 없음')
    return row
  }

  async requireSystem(systemId: string): Promise<SystemRow> {
    const system = await this.store.system(systemId)
    if (!system) throw new DomainError('not-found', '시스템 없음')
    return system
  }

  async requireTemplateVersion(id: string): Promise<TemplateVersionRow> {
    const version = await this.templates.version(id)
    if (!version) throw new DomainError('not-found', '평가표 버전 없음')
    return version
  }

  async requireVersionMeta(versionId: string) {
    const meta = await this.store.version(versionId)
    if (!meta) throw new DomainError('not-found', '평가 버전 없음')
    return meta
  }

  async editable(actor: Subject, code: string, versionNo: number) {
    const { artifact, version } = await this.load(actor, code, versionNo)
    if (artifact.snapshot.lifecycle !== 'active') throw new DomainError('conflict', '폐기된 평가')
    if (!isEditableVersion(version)) throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
    const row = await this.requireRow(artifact.snapshot.id)
    const system = await this.requireSystem(row.systemId)
    const meta = await this.requireVersionMeta(version.id)
    const templateVersion = await this.requireTemplateVersion(meta.templateVersionId)
    const body = checkBody(
      version.body,
      templateVersion.items.map((i) => i.no),
    )
    const division = artifact.snapshot.divisionCodes[0] ?? system.divisionCode
    return { artifact, version, row, system, meta, templateVersion, body, division }
  }
}
