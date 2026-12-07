import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactReader, formatCitation } from '../../artifacts/index.js'
import type { FindingStatus } from '../domain/finding.js'
import type { Severity } from '../domain/result.js'
import { parseBody } from '../domain/rev-body.js'
import type { GroundRef } from '../domain/templates.js'
import { FINDING_STORE, type FindingStore } from './finding.store.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

export interface EvidenceChecklistItem {
  /** `REV-0001@v2 C-3` */
  citation: string
  itemNo: number
  question: string
  answer: 'met' | 'unmet' | 'na' | null
  note: string
  grounds: GroundRef[]
}

export interface EvidenceFinding {
  /** `REV-0001@v2 F-1` */
  citation: string
  no: number
  title: string
  severity: Severity
  status: FindingStatus
  grounds: GroundRef[]
}

export interface EvidenceReview {
  /** `REV-0001@v2` */
  citation: string
  code: string
  versionNo: number
  title: string
  gate: string
  checklist: EvidenceChecklistItem[]
  findings: EvidenceFinding[]
  technologyIds: string[]
}

export interface EvidenceRef {
  code: string
  versionNo: number
  target: 'version' | 'checklist' | 'finding'
  no?: number | undefined
}

export interface ResolvedEvidence {
  label: string
  title: string | null
  /** 인용한 버전이 대체·폐기됐는지 */
  retired: boolean
  answer?: 'met' | 'unmet' | 'na' | null
  severity?: Severity
  status?: FindingStatus
}

type ApprovedVersion = Awaited<ReturnType<ArtifactReader['approvedUnchecked']>>[number]['approved']

/** 게이트마다 최신 승인(승인 시각이 가장 늦은) 리뷰, 게이트 순서대로 */
function latestApprovedPerGate<
  Row extends { gate: { id: string; sortOrder: number }; artifact: { code: string } },
>(rows: readonly Row[], byCode: ReadonlyMap<string, { approved: { approvedAt: Date | null } }>): Row[] {
  const latest = new Map<string, { row: Row; approvedAt: number }>()
  for (const row of rows) {
    const found = byCode.get(row.artifact.code)
    if (!found) continue
    const at = found.approved.approvedAt?.getTime() ?? 0
    const prev = latest.get(row.gate.id)
    if (!prev || prev.approvedAt < at) latest.set(row.gate.id, { row, approvedAt: at })
  }
  return [...latest.values()].sort((a, b) => a.row.gate.sortOrder - b.row.gate.sortOrder).map((l) => l.row)
}

export const evidenceLabel = (r: EvidenceRef): string =>
  `${formatCitation(r.code, r.versionNo)}${r.target === 'checklist' ? ` C-${r.no}` : r.target === 'finding' ? ` F-${r.no}` : ''}`

/**
 * 다른 영역(컴플라이언스)이 쓰는 리뷰 공개 서비스(006 research C8). 리뷰 본문·체크리스트·지적사항 해석은 이 모듈만 한다.
 */
@Injectable()
export class ReviewEvidence {
  private readonly logger = new Logger('review-evidence')

  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(FINDING_STORE) private readonly findings: FindingStore,
    @Inject(Database) private readonly db: Database,
  ) {}

  /**
   * 시스템의 게이트마다 최신 승인 리뷰 버전: 체크리스트 응답(템플릿 근거 포함), 지적사항(현재 상태), 주요 사용 기술.
   * viewer가 볼 수 있는 리뷰만 낸다. viewer가 null이면 권한과 무관하게(시스템 판정용) 낸다.
   */
  async forSystem(systemId: string, viewer: Subject | null): Promise<EvidenceReview[]> {
    const merged = await this.db.client.system.findMany({
      where: { mergedIntoId: systemId },
      select: { id: true },
    })
    const rows = await this.db.client.review.findMany({
      where: { systemId: { in: [systemId, ...merged.map((m) => m.id)] }, discardedAt: null },
      select: {
        artifactId: true,
        gate: { select: { id: true, name: true, sortOrder: true } },
        artifact: { select: { code: true } },
      },
    })
    const codes = rows.map((r) => r.artifact.code)
    const loaded = viewer
      ? await this.reader.approvedVisible(viewer, codes)
      : await this.reader.approvedUnchecked(codes)
    const byCode = new Map(loaded.map((l) => [l.artifact.snapshot.code, l]))
    const result: EvidenceReview[] = []
    for (const row of latestApprovedPerGate(rows, byCode)) {
      const found = byCode.get(row.artifact.code)
      if (!found) continue
      const evidence = await this.evidenceOf(row, found.approved)
      if (evidence) result.push(evidence)
    }
    return result
  }

  private async evidenceOf(
    row: { artifactId: string; gate: { name: string }; artifact: { code: string } },
    approved: ApprovedVersion,
  ): Promise<EvidenceReview | null> {
    const code = row.artifact.code
    let body
    try {
      body = parseBody(approved.body)
    } catch (error) {
      // 근거 목록은 여러 리뷰를 모아 보여 준다. 본문을 못 읽는 리뷰 하나(모듈 이전 본문 등) 때문에 목록 전체를 막지 않고 빼되, 찾을 수 있게 남긴다
      this.logger.warn(
        `리뷰 근거에서 제외(본문 해석 실패): ${code} v${approved.versionNo} — ${String(error)}`,
      )
      return null
    }
    const checklist = await this.gates.checklist(body.templates.checklistVersionId)
    const items = new Map((checklist?.items ?? []).map((i) => [i.no, i]))
    const base = formatCitation(code, approved.versionNo)
    return {
      citation: base,
      code,
      versionNo: approved.versionNo,
      title: approved.title,
      gate: row.gate.name,
      checklist: body.answers.flatMap((a) => {
        const item = items.get(a.itemNo)
        return item
          ? [
              {
                citation: `${base} C-${a.itemNo}`,
                itemNo: a.itemNo,
                question: item.question,
                answer: a.answer,
                note: a.note,
                grounds: item.grounds,
              },
            ]
          : []
      }),
      findings: (await this.findings.list(row.artifactId)).map((f) => ({
        citation: `${base} F-${f.no}`,
        no: f.no,
        title: f.title,
        severity: f.severity,
        status: f.status,
        grounds: f.grounds,
      })),
      technologyIds: body.technologyIds,
    }
  }

  /** 인용의 현재 표시값(FR-017, US3-3). 체크리스트 응답은 인용한 버전 값, 지적사항은 현재 상태 */
  async resolve(refs: readonly EvidenceRef[]): Promise<Map<string, ResolvedEvidence>> {
    const result = new Map<string, ResolvedEvidence>()
    for (const ref of refs) {
      const label = evidenceLabel(ref)
      if (result.has(label)) continue
      const target = await orNullIfMissing(this.reader.unchecked(ref.code))
      const version = target?.versions.find((v) => v.versionNo === ref.versionNo)
      const retired =
        !target ||
        !version ||
        target.artifact.snapshot.lifecycle !== 'active' ||
        version.status === 'superseded' ||
        version.status === 'deprecated'
      const view: ResolvedEvidence = { label, title: version?.title ?? null, retired }
      if (target && version && ref.target === 'checklist' && target.artifact.snapshot.type === 'REV') {
        try {
          const found = parseBody(version.body).answers.find((a) => a.itemNo === ref.no)
          if (found) view.answer = found.answer
        } catch {
          // 본문을 읽을 수 없으면 항목 값 없이 둔다
        }
      }
      if (target && ref.target === 'finding' && ref.no !== undefined) {
        const finding = await this.findings.get(target.artifact.snapshot.id, ref.no)
        if (finding) {
          view.title = finding.title
          view.severity = finding.severity
          view.status = finding.status
        }
      }
      result.set(label, view)
    }
    return result
  }
}
