import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ArtifactReader, formatCitation, isEditableVersion } from '../../artifacts/index.js'
import { canEditPrinciple } from '../domain/principle-access.js'
import {
  isRequirementPrinciple,
  parseAnyBody,
  PRINCIPLE_SCHEMA,
  type RequirementResponse,
  responseOf,
  scopeClients,
  scopeDivisions,
} from '../domain/principle-body.js'

/** 069 AI 대응 전략 초안에 줄 요구사항 원칙 한 판 */
export interface RequirementContext {
  code: string
  citation: string
  name: string
  statement: string
  details: string[]
  source: string
  response: RequirementResponse
  divisionCodes: string[]
  clientIds: string[]
}

/**
 * 069 요구사항 원칙 초안을 AI 대응 전략 초안용으로 읽는다. 그 초안을 고칠 수 있는 사람만, 고칠 수 있는 판만.
 * 원칙 규칙(판·범위·요구사항 판정)은 이 모듈이 갖고, 모델 호출은 advisor가 한다
 */
@Injectable()
export class RequirementContextQuery {
  constructor(@Inject(ArtifactReader) private readonly reader: ArtifactReader) {}

  async editable(actor: Subject, code: string, versionNo: number): Promise<RequirementContext> {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const s = artifact.snapshot
    const version = versions.find((v) => v.versionNo === versionNo)
    if (s.type !== 'PRN' || !version) throw new DomainError('not-found', '원칙 없음')
    const area = s.architectArea
    if (!area || s.lifecycle !== 'active' || !canEditPrinciple(actor, area, s.divisionCodes))
      throw new DomainError('forbidden', '원칙 편집 권한 없음')
    if (!isEditableVersion(version)) throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
    const parsed = parseAnyBody(version.bodySchema, version.body)
    if (parsed.schema !== PRINCIPLE_SCHEMA || !isRequirementPrinciple(version.title, parsed.body.scope.kind))
      throw new DomainError('validation', '요구사항 원칙이 아님', {
        errors: [
          { field: 'response', message: '대응 전략은 요구사항 원칙(이름 [번호], 고객사 범위)에만 씁니다' },
        ],
      })
    const body = parsed.body
    return {
      code,
      citation: formatCitation(code, versionNo),
      name: version.title,
      statement: body.statement,
      details: body.dos,
      source: body.problem,
      response: responseOf(body),
      divisionCodes: scopeDivisions(body.scope),
      clientIds: scopeClients(body.scope),
    }
  }
}
