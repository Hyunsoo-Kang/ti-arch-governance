import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import type { AdrScope } from '../domain/adr-body.js'
import { AdrViews } from './adr-views.js'
import { AdrWriter } from './adr-writer.js'

export interface AdrProposal {
  area: ArchitectArea
  title: string
  scope: AdrScope
  projectCode?: string | undefined
  context: string
  options: { name: string; pros: string[]; cons: string[] }[]
  systemIds: string[]
  /** 승인 원칙·기준선 항목 인용 */
  grounds: string[]
}

/**
 * 다른 영역(007 AI 권고)이 ADR 초안을 만드는 공개 서비스(research R10). 004 초안 생성·저장과 같은 검증·권한·번호를 쓴다.
 * 결정은 비워 둔다(사람이 고른다). 근거는 초안 저장 규칙(승인 버전만)을 그대로 따른다.
 */
@Injectable()
export class AdrDrafts {
  constructor(
    @Inject(AdrWriter) private readonly writer: AdrWriter,
    @Inject(AdrViews) private readonly views: AdrViews,
  ) {}

  async createFromProposal(actor: Subject, input: AdrProposal): Promise<{ code: string; versionNo: number }> {
    const { code } = await this.writer.create(actor, {
      area: input.area,
      title: input.title,
      scope: input.scope,
      ...(input.projectCode ? { projectCode: input.projectCode } : {}),
    })
    const version = await this.views.version(actor, code, 1)
    await this.writer.saveDraft(actor, code, 1, version.etag, {
      title: input.title,
      scope: input.scope,
      context: input.context,
      drivers: [],
      options: input.options,
      decision: null,
      consequences: { positive: [], negative: [], risks: [] },
      technologyIds: [],
      systemIds: input.systemIds,
      grounds: input.grounds,
      supersedes: [],
    })
    return { code, versionNo: 1 }
  }
}
