import { Inject, Injectable } from '@nestjs/common'
import { isUUID } from 'class-validator'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { GetArtifactQuery, GetVersionQuery, parseCitation } from '../../artifacts/index.js'
import { ProjectService, SystemService } from '../../taxonomy/index.js'
import { ArtifactDigests } from './artifact-digest.js'
import type { TransferGate } from './transfer-policy.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'
import { RequestQueries } from './request.queries.js'
import { GET_ADVICE } from './tools/advice-tool.js'

export type ContextKind = 'artifact' | 'project' | 'system' | 'advice'

export interface ContextInput {
  kind: ContextKind
  ref: string
}

/** 맥락 칩(008 data-model ChatContextChip). 질문 행 `context`에도 이 모양으로 남는다(FR-014) */
export interface ContextChip {
  kind: ContextKind
  /** artifact는 CODE@vN, project는 {부문}/{코드}, system·advice는 id */
  ref: string
  versionNo: number | null
  title: string
  status: string | null
  draft: boolean
  transferBlocked: boolean
  /** 도구 입력(승인 산출물·프로젝트·시스템은 조회 도구로 읽어 seen에 넣는다) */
  tool: {
    name: 'get_artifact' | 'get_project' | 'get_system' | typeof GET_ADVICE
    input: Record<string, string>
  } | null
}

const DRAFT_TEXT_MAX = 6000

const STAGE_TITLE = { presales: '사전영업 브리프', rfp: 'RFP 권고', proposal: '제안 초안' } as const

const notFound = () => new DomainError('not-found', '맥락 대상을 찾을 수 없음')

/**
 * 화면 맥락 풀기(008 research R4, FR-010~FR-013). 웹이 보낸 칩을 믿지 않고 질문자 권한·전송 정책으로 다시 푼다.
 * 볼 수 없으면 없는 것과 같다(존재 비노출).
 */
@Injectable()
export class ChatContexts {
  constructor(
    @Inject(GetArtifactQuery) private readonly artifacts: GetArtifactQuery,
    @Inject(GetVersionQuery) private readonly versions: GetVersionQuery,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(RequestQueries) private readonly requests: RequestQueries,
  ) {}

  async chip(actor: Subject, input: ContextInput, gate: TransferGate): Promise<ContextChip> {
    if (input.kind === 'artifact') return this.artifact(actor, input.ref, gate)
    if (input.kind === 'project') return this.project(actor, input.ref, gate)
    if (input.kind === 'advice') return this.advice(actor, input.ref, gate)
    return this.system(input.ref)
  }

  /** 초안 맥락 본문(도구로 읽을 수 없는 것). 승인본은 get_artifact 도구로 읽는다 */
  async draftText(actor: Subject, chip: ContextChip): Promise<string> {
    const parsed = parseCitation(chip.ref)
    if (!parsed) return ''
    const version = await this.versions.execute(actor, parsed.code, parsed.versionNo)
    const text = JSON.stringify({ title: version.title, body: version.body })
    return text.length > DRAFT_TEXT_MAX ? `${text.slice(0, DRAFT_TEXT_MAX)}…` : text
  }

  private async artifact(actor: Subject, ref: string, gate: TransferGate): Promise<ContextChip> {
    const [code, version] = ref.trim().toUpperCase().split('@V')
    if (!code) throw notFound()
    const detail = await orNullIfMissing(this.artifacts.execute(actor, code))
    // 영업처럼 리뷰·평가를 결과로만 보는 사람은 상세 대신 결과 요약으로 푼다(버전을 알 때만)
    if (!detail) return this.progressOnly(actor, code, version ? Number(version) : null, gate)
    const versionNo = version ? Number(version) : (detail.approvedVersionNo ?? detail.latestVersionNo)
    const row = detail.versions.find((v) => v.versionNo === versionNo)
    if (!row) throw notFound()
    const citation = `${detail.code}@v${versionNo}`
    const draft = !row.approvedAt
    const blocked = gate.blocked(detail.divisions.map((d) => d.code))
    return {
      kind: 'artifact',
      ref: citation,
      versionNo,
      title: row.title,
      status: row.status,
      draft,
      transferBlocked: blocked,
      tool: draft || blocked ? null : { name: 'get_artifact', input: { citation } },
    }
  }

  private async progressOnly(
    actor: Subject,
    code: string,
    versionNo: number | null,
    gate: TransferGate,
  ): Promise<ContextChip> {
    const type = code.slice(0, 3)
    if (versionNo === null || (type !== 'REV' && type !== 'CMP')) throw notFound()
    const citation = `${code}@v${versionNo}`
    const digest = await this.digests.digest(actor, citation)
    if (!digest) throw notFound()
    const blocked = gate.blocked(digest.divisions)
    return {
      kind: 'artifact',
      ref: citation,
      versionNo,
      title: digest.title,
      status: 'approved',
      draft: false,
      transferBlocked: blocked,
      tool: blocked ? null : { name: 'get_artifact', input: { citation } },
    }
  }

  private async project(actor: Subject, ref: string, gate: TransferGate): Promise<ContextChip> {
    const view = ref.includes('/')
      ? await this.projects.findByKey(actor, ref.split('/')[0] ?? '', ref.split('/')[1] ?? '')
      : await orNullIfMissing(this.projects.get(actor, ref))
    if (!view) throw notFound()
    const blocked = gate.blocked([view.division])
    return {
      kind: 'project',
      ref: `${view.division}/${view.code}`,
      versionNo: null,
      title: view.name,
      status: view.status,
      draft: false,
      transferBlocked: blocked,
      tool: blocked
        ? null
        : { name: 'get_project', input: { divisionCode: view.division, projectCode: view.code } },
    }
  }

  /**
   * 보고 있는 AI 권고(047). 끝난 권고만 — 진행 중이면 읽을 내용이 없다. 제목에 단계를 넣어 칩만 봐도 브리프인지 권고서인지 안다
   */
  private async advice(actor: Subject, ref: string, gate: TransferGate): Promise<ContextChip> {
    if (!isUUID(ref)) throw notFound()
    // 제안 초안(054)은 권고 본문이 없어 따로 읽는다
    const found =
      (await orNullIfMissing(this.requests.forChat(actor, ref))) ??
      (await orNullIfMissing(this.requests.proposalForChat(actor, ref)))
    if (!found) throw notFound()
    const { request } = found
    const blocked = request.division ? gate.blocked([request.division]) : false
    return {
      kind: 'advice',
      ref: request.id,
      versionNo: null,
      title: `${request.displayId} · ${STAGE_TITLE[request.stage]}`,
      status: request.stage,
      draft: false,
      transferBlocked: blocked,
      tool: blocked ? null : { name: GET_ADVICE, input: { requestId: request.id } },
    }
  }

  /** 시스템은 전사가 읽을 수 있는 기준 데이터다. 관련 산출물의 권한·전송 정책은 get_system 도구가 거른다 */
  private async system(ref: string): Promise<ContextChip> {
    // id 열이 uuid라 형식이 틀린 값은 DB에 묻지 않고 없음으로 답한다(DB 장애는 그대로 던진다)
    if (!isUUID(ref)) throw notFound()
    const found = (await this.systems.resolve([ref])).get(ref)
    if (!found) throw notFound()
    return {
      kind: 'system',
      ref: found.id,
      versionNo: null,
      title: found.name,
      status: found.active ? 'active' : 'retired',
      draft: false,
      transferBlocked: false,
      tool: { name: 'get_system', input: { name: found.name } },
    }
  }
}
