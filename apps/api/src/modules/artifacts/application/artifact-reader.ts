import { Inject, Injectable } from '@nestjs/common'
import type { ArtifactType, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import type { Artifact, VersionState } from '../domain/artifact.js'
import { parseCode } from '../domain/artifact-code.js'
import type { ReferenceRelation } from '../domain/reference.js'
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

  /**
   * 버전 id로 그 버전의 내용과 산출물 종류·부문을 읽는다(권한과 무관, 시스템 판정용: AI 초안 점수 등).
   * 다른 모듈이 artifact_version·artifact 표를 include로 직접 읽지 않게 한다.
   */
  async versionContent(versionId: string): Promise<VersionContent | null> {
    const row = await this.db.client.artifactVersion.findUnique({
      where: { id: versionId },
      select: {
        id: true,
        versionNo: true,
        title: true,
        body: true,
        artifact: { select: { code: true, type: true, divisions: { select: { divisionId: true } } } },
      },
    })
    if (!row) return null
    return {
      versionId: row.id,
      code: row.artifact.code,
      versionNo: row.versionNo,
      type: row.artifact.type,
      title: row.title,
      body: row.body,
      divisionIds: row.artifact.divisions.map((d) => d.divisionId),
    }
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

  /**
   * 버전(들)에서 나가는 커널 참조(생성 순). artifact_reference는 커널 표이므로 영역 모듈은 표를 직접 읽지 않고
   * 이것으로 받는다. 인용 문자열은 formatCitation(toCode, toVersionNo).
   */
  async outgoing(
    versionIds: string | readonly string[],
    relations: ReferenceRelation | readonly ReferenceRelation[],
  ): Promise<ReferenceRecord[]> {
    const from = typeof versionIds === 'string' ? [versionIds] : [...versionIds]
    if (from.length === 0) return []
    const rows = await this.db.client.artifactReference.findMany({
      where: {
        fromVersionId: { in: from },
        relation: { in: typeof relations === 'string' ? [relations] : [...relations] },
      },
      select: referenceSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    })
    return rows.map(referenceRecordOf)
  }

  /** 참조 id로(영역 행이 참조 id를 들고 있을 때) */
  async referencesByIds(ids: readonly string[]): Promise<ReferenceRecord[]> {
    if (ids.length === 0) return []
    const rows = await this.db.client.artifactReference.findMany({
      where: { id: { in: [...ids] } },
      select: referenceSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    })
    return rows.map(referenceRecordOf)
  }

  /** 한 관계의 산출물 사이 간선(어느 버전에서 나갔든): 출발 산출물 코드 → 대상 코드. 대상 종류로 거른다 */
  async edges(
    relation: ReferenceRelation,
    targetType: ArtifactType,
  ): Promise<{ fromCode: string; toCode: string }[]> {
    const rows = await this.db.client.artifactReference.findMany({
      where: { relation, to: { type: targetType } },
      select: { to: { select: { code: true } }, from: { select: { artifact: { select: { code: true } } } } },
    })
    return rows.map((r) => ({ fromCode: r.from.artifact.code, toCode: r.to.code }))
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

/** 버전 하나의 내용(본문은 영역 모듈이 자기 형식으로 읽는다) */
export interface VersionContent {
  versionId: string
  code: string
  versionNo: number
  type: ArtifactType
  title: string
  body: unknown
  divisionIds: string[]
}

/** 커널 참조 한 줄(artifact_reference + 대상 산출물의 지금 상태) */
export interface ReferenceRecord {
  id: string
  fromVersionId: string
  relation: ReferenceRelation
  toArtifactId: string
  toCode: string
  toVersionNo: number
  needsReview: boolean
  target: { type: ArtifactType; lifecycle: 'active' | 'deprecated'; approvedVersionNo: number | null }
}

const referenceSelect = {
  id: true,
  fromVersionId: true,
  relation: true,
  toArtifactId: true,
  toVersionNo: true,
  needsReview: true,
  to: { select: { code: true, type: true, lifecycle: true, approvedVersionNo: true } },
} as const

function referenceRecordOf(row: {
  id: string
  fromVersionId: string
  relation: ReferenceRelation
  toArtifactId: string
  toVersionNo: number
  needsReview: boolean
  to: {
    code: string
    type: ArtifactType
    lifecycle: 'active' | 'deprecated'
    approvedVersionNo: number | null
  }
}): ReferenceRecord {
  const { to, ...rest } = row
  return {
    ...rest,
    toCode: to.code,
    target: { type: to.type, lifecycle: to.lifecycle, approvedVersionNo: to.approvedVersionNo },
  }
}

export function userRef(users: Map<string, UserRefView>, id: string): UserRefView {
  return users.get(id) ?? { id, name: '', active: false }
}
