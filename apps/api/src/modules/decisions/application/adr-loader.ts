import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ArtifactReader, isEditableVersion } from '../../artifacts/index.js'
import { ArchitectDirectory } from '../../users/index.js'
import { canEditAdr } from './adr-access.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
export type AdrArtifact = Loaded['artifact']
export type AdrVersion = Loaded['versions'][number]

@Injectable()
export class AdrLoader {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
  ) {}

  async areaOf(artifact: AdrArtifact): Promise<ArchitectArea> {
    const row = await this.adrs.adr(artifact.snapshot.id)
    if (!row) throw new DomainError('not-found', 'ADR 없음')
    return row.architectArea
  }

  /** 담당자가 그 영역·범위 아키텍트인가(아니면 제안) */
  async ownerIsArchitect(artifact: AdrArtifact, area: ArchitectArea): Promise<boolean> {
    const owners = await this.architects.architects(area, artifact.snapshot.divisionCodes)
    return owners.some((a) => a.userId === artifact.snapshot.ownerId)
  }

  async loadEditable(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'ADR') throw new DomainError('not-found', 'ADR 없음')
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    const area = await this.areaOf(artifact)
    if (artifact.snapshot.lifecycle !== 'active' || !canEditAdr(actor, area, artifact.snapshot))
      throw new DomainError('forbidden', 'ADR 편집 권한 없음')
    if (!isEditableVersion(version)) throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
    return { artifact, version, area }
  }
}
