import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import type { Artifact, VersionState } from '../domain/artifact.js'
import { parseCode } from '../domain/artifact-code.js'
import { can, recordDenial, resourceOf } from './artifact-access.js'
import { ARTIFACT_REPOSITORY, type ArtifactRepository } from './artifact.repository.js'
import type { DivisionRefView, UserRefView } from './artifact-views.js'

@Injectable()
export class ArtifactReader {
  constructor(
    @Inject(ARTIFACT_REPOSITORY) private readonly artifacts: ArtifactRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async visible(
    actor: Subject,
    code: string,
  ): Promise<{ artifact: Artifact; versions: Readonly<VersionState>[] }> {
    const artifact = parseCode(code) ? await this.artifacts.load(code) : null
    const versions = artifact
      ? artifact.versions.filter((v) => can(actor, 'artifact.read', resourceOf(artifact.snapshot, v)))
      : []
    if (!artifact || versions.length === 0) {
      await recordDenial(this.db, this.audit, code, null)
      throw new DomainError('not-found', '산출물 없음')
    }
    return { artifact, versions }
  }

  peek(actor: Subject, artifact: Artifact | null, versionNo: number): Readonly<VersionState> | null {
    const version = artifact?.versions.find((v) => v.versionNo === versionNo)
    return artifact && version && can(actor, 'artifact.read', resourceOf(artifact.snapshot, version))
      ? version
      : null
  }

  async users(ids: readonly (string | null)[]): Promise<Map<string, UserRefView>> {
    const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))]
    const rows = await this.db.client.user.findMany({
      where: { id: { in: wanted } },
      select: { id: true, name: true, status: true },
    })
    return new Map(rows.map((u) => [u.id, { id: u.id, name: u.name, active: u.status === 'active' }]))
  }

  async approvedVisible(
    actor: Subject,
    codes: readonly string[],
  ): Promise<{ artifact: Artifact; approved: Readonly<VersionState> }[]> {
    const loaded = await this.artifacts.loadMany(codes)
    return loaded.flatMap((artifact) => {
      const approved = artifact.approved
      return approved && can(actor, 'artifact.read', resourceOf(artifact.snapshot, approved))
        ? [{ artifact, approved }]
        : []
    })
  }

  /** 권한과 무관하게 승인본을 읽는다(시스템 판정용: 기준선 대비 검사 등). 결과 내용은 호출 쪽이 권한에 맞게 가린다 */
  async approvedUnchecked(
    codes: readonly string[],
  ): Promise<{ artifact: Artifact; approved: Readonly<VersionState> }[]> {
    const loaded = await this.artifacts.loadMany(codes)
    return loaded.flatMap((artifact) =>
      artifact.approved ? [{ artifact, approved: artifact.approved }] : [],
    )
  }

  async unchecked(code: string): Promise<{ artifact: Artifact; versions: Readonly<VersionState>[] }> {
    const artifact = await this.artifacts.load(code)
    if (!artifact) throw new DomainError('not-found', '산출물 없음')
    return { artifact, versions: [...artifact.versions] }
  }

  async locate(versionId: string): Promise<{ code: string; versionNo: number } | null> {
    const row = await this.db.client.artifactVersion.findUnique({
      where: { id: versionId },
      select: { versionNo: true, artifact: { select: { code: true } } },
    })
    return row ? { code: row.artifact.code, versionNo: row.versionNo } : null
  }

  /** CODE@vN의 버전 id. 없으면 null */
  async versionId(code: string, versionNo: number): Promise<string | null> {
    const row = await this.db.client.artifactVersion.findFirst({
      where: { versionNo, artifact: { code } },
      select: { id: true },
    })
    return row?.id ?? null
  }

  /** 산출물 코드별 승인 버전 번호와 수명 상태(인용이 아직 현재 승인본인지 볼 때) */
  async approvedVersionNos(
    codes: readonly string[],
  ): Promise<{ code: string; approvedVersionNo: number | null; lifecycle: string }[]> {
    return this.db.client.artifact.findMany({
      where: { code: { in: [...codes] } },
      select: { code: true, approvedVersionNo: true, lifecycle: true },
    })
  }

  /** from 버전이 to 버전을 근거(grounds)로 인용하는가 */
  async citesGround(
    from: { code: string; versionNo: number },
    to: { code: string; versionNo: number },
  ): Promise<boolean> {
    const count = await this.db.client.artifactReference.count({
      where: {
        relation: 'grounds',
        toVersionNo: to.versionNo,
        to: { code: to.code },
        from: { versionNo: from.versionNo, artifact: { code: from.code } },
      },
    })
    return count > 0
  }

  async codeOf(artifactId: string): Promise<string | null> {
    const row = await this.db.client.artifact.findUnique({
      where: { id: artifactId },
      select: { code: true },
    })
    return row?.code ?? null
  }

  async divisions(codes: readonly DivisionCode[]): Promise<DivisionRefView[]> {
    const rows = await this.db.client.division.findMany({
      where: { code: { in: [...codes] } },
      select: { id: true, code: true, name: true },
      orderBy: { sortOrder: 'asc' },
    })
    return rows.map((row) => ({ id: row.id, code: row.code as DivisionCode, name: row.name }))
  }
}

export function userRef(users: Map<string, UserRefView>, id: string): UserRefView {
  return users.get(id) ?? { id, name: '', active: false }
}
