import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import {
  type ArchitectArea,
  authorize,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, formatCitation, type UserRefView, userRef } from '../../artifacts/index.js'
import { areasOf } from '../domain/principle-access.js'
import { parseBody, type PrincipleScope, scopeDivisions } from '../domain/principle-body.js'
import { placeAfter } from '../domain/catalog-rank.js'
import { PRINCIPLE_REPOSITORY, type PrincipleRepository } from './principle.repository.js'

const AREAS: readonly ArchitectArea[] = ['AA', 'TA', 'DA']

export interface CatalogEntryView {
  code: string
  citation: string
  name: string
  scope: PrincipleScope
  statement: string
  rationale: string
  implications: string
  approvedAt: string
  needsReview: boolean
}

export interface CatalogAreaView {
  area: ArchitectArea
  principles: CatalogEntryView[]
}

@Injectable()
export class PrincipleCatalog {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(PRINCIPLE_REPOSITORY) private readonly principles: PrincipleRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async catalog(actor: Subject, division?: DivisionCode): Promise<CatalogAreaView[]> {
    return (await this.entries(actor, division)).map(({ area, principles }) => ({
      area,
      principles: principles.map((p) => p.view),
    }))
  }

  async move(actor: Subject, code: string, after: string | null): Promise<void> {
    await this.db.transaction(async () => {
      const ranked = await this.principles.ranked()
      const target = ranked.find((r) => r.code === code)
      if (!target) throw new DomainError('validation', '카탈로그에 있는 승인된 원칙만 옮길 수 있음')
      if (!areasOf(actor).includes(target.area))
        throw new DomainError('forbidden', '해당 영역 아키텍트만 순서를 바꿀 수 있음')
      const visible = new Set(
        (await this.reader.approvedVisible(actor, [code, ...(after ? [after] : [])])).map(
          (v) => v.artifact.snapshot.code,
        ),
      )
      if (!visible.has(code) || (after && !visible.has(after)))
        throw new DomainError('not-found', '원칙 없음')
      const area = ranked.filter((r) => r.area === target.area)
      const anchor = after ? area.find((r) => r.code === after) : null
      if (after && !anchor) throw new DomainError('validation', '같은 영역의 원칙 뒤로만 옮길 수 있음')
      const neighbors = (list: typeof area) => {
        const i = list.findIndex((r) => r.code === code)
        return { before: list[i - 1]?.code ?? null, after: list[i + 1]?.code ?? null }
      }
      const before = neighbors(area)
      const { rank, renumbered } = placeAfter(
        area.map((r) => ({ id: r.artifactId, rank: r.rank })),
        target.artifactId,
        anchor?.artifactId ?? null,
      )
      for (const [artifactId, next] of renumbered ?? [])
        await this.principles.setCatalogRank(artifactId, next)
      await this.principles.setCatalogRank(target.artifactId, rank)
      const moved = area
        .map((r) => ({
          ...r,
          rank: r.artifactId === target.artifactId ? rank : (renumbered?.get(r.artifactId) ?? r.rank),
        }))
        .sort((a, b) => a.rank - b.rank)
      await this.audit.record({
        action: 'principle.catalog_moved',
        targetType: 'artifact',
        targetId: code,
        before,
        after: neighbors(moved),
      })
    })
  }

  async export(
    actor: Subject,
    input: { code?: string | undefined; division?: DivisionCode | undefined },
  ): Promise<{ exportId: string; exportedAt: string; exporter: UserRefView; entries: CatalogEntryView[] }> {
    const areas = await this.entries(actor, input.division, input.code)
    const all = areas.flatMap((a) => a.principles)
    if (all.length === 0) throw new DomainError('not-found', '반출할 원칙이 없음')
    if (!all.every((p) => p.exportable)) throw new DomainError('forbidden', '반출 권한 없음')
    const exportId = randomUUID()
    const exportedAt = new Date()
    const entries = all.map((p) => p.view)
    await this.audit.record({
      action: 'principle.exported',
      targetType: 'export',
      targetId: exportId,
      after: {
        exportId,
        scope: { principleCode: input.code ?? null, division: input.division ?? null },
        citations: entries.map((e) => e.citation),
      },
    })
    const users = await this.reader.users([actor.userId])
    return { exportId, exportedAt: exportedAt.toISOString(), exporter: userRef(users, actor.userId), entries }
  }

  private async entries(actor: Subject, division?: DivisionCode, code?: string) {
    const ranked = (await this.principles.ranked()).filter((r) => !code || r.code === code)
    const visible = new Map(
      (
        await this.reader.approvedVisible(
          actor,
          ranked.map((r) => r.code),
        )
      ).map((v) => [v.artifact.snapshot.code, v]),
    )
    return AREAS.map((area) => ({
      area,
      principles: ranked
        .filter((r) => r.area === area)
        .flatMap((r) => {
          const hit = visible.get(r.code)
          if (!hit || hit.artifact.snapshot.lifecycle !== 'active') return []
          const body = parseBody(hit.approved.body)
          const scope = scopeDivisions(body.scope)
          if (division && !scope.includes(division) && !scope.includes('COMMON')) return []
          const resource = {
            type: hit.artifact.snapshot.type,
            architectArea: hit.artifact.snapshot.architectArea,
            divisionCodes: hit.artifact.snapshot.divisionCodes,
            authorId: hit.artifact.snapshot.authorId,
            ownerId: hit.artifact.snapshot.ownerId,
            participantIds: [],
            approved: true,
          }
          return [
            {
              exportable: authorize(actor, 'artifact.export', resource),
              view: {
                code: r.code,
                citation: formatCitation(r.code, hit.approved.versionNo),
                name: hit.approved.title,
                scope: body.scope,
                statement: body.statement,
                rationale: body.rationale,
                implications: body.implications,
                approvedAt: (hit.approved.approvedAt ?? new Date()).toISOString(),
                needsReview: hit.approved.needsReviewSince !== null,
              },
            },
          ]
        }),
    }))
  }
}
