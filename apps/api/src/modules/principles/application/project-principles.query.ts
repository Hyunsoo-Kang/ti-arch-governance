import { Inject, Injectable } from '@nestjs/common'
import { REQUIREMENT_ID_PATTERN } from '@tig/rules'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import { ArtifactReader, ListArtifactsQuery, type VersionStatus } from '../../artifacts/index.js'
import { parseAnyBody, PRINCIPLE_SCHEMA, responseOf } from '../domain/principle-body.js'

const BATCH = 100
const MAX_ROUNDS = 5

export interface ProjectPrinciple {
  code: string
  area: ArchitectArea
  name: string
  /** 이름 맨 앞 `[번호]`. 없으면 null */
  requirementId: string | null
  status: VersionStatus
}

export interface ProjectPrincipleText extends ProjectPrinciple {
  statement: string
  goal: string
  strategies: string[]
  /** 제안서 내용을 쓸 때만 보내는 자세한 대응 */
  detail: { strategies: string[]; tasks: string[]; risks: string[] }
}

const joined = (a: string, b: string) => [a, b].filter(Boolean).join(' — ')

const byRequirement = (a: ProjectPrinciple, b: ProjectPrinciple) =>
  Number(a.requirementId === null) - Number(b.requirementId === null) ||
  (a.requirementId ?? '').localeCompare(b.requirementId ?? '', 'ko', { numeric: true }) ||
  a.code.localeCompare(b.code)

/** 072 프로젝트에 붙은 원칙(067) 가운데 보는 사람이 볼 수 있는 것. 초안도 넣는다 — 제안은 승인 전에 짠다 */
@Injectable()
export class ProjectPrinciplesQuery {
  constructor(
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
  ) {}

  /** project는 `{부문}/{코드}` */
  async execute(actor: Subject, project: string): Promise<ProjectPrinciple[]> {
    const out: ProjectPrinciple[] = []
    let cursor: string | undefined
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const page = await this.list.execute(actor, {
        type: 'PRN',
        project,
        includeDeprecated: false,
        cursor,
        limit: BATCH,
      })
      for (const item of page.items)
        out.push({
          code: item.code,
          area: item.architectArea as ArchitectArea,
          name: item.title,
          requirementId: REQUIREMENT_ID_PATTERN.exec(item.title.trim())?.[1]?.trim() ?? null,
          status: item.status,
        })
      if (!page.nextCursor) break
      cursor = page.nextCursor
    }
    return out.sort(byRequirement)
  }

  /** 본문까지. 승인본이 있으면 승인본, 없으면 볼 수 있는 마지막 버전 */
  async withText(actor: Subject, project: string): Promise<ProjectPrincipleText[]> {
    const items = await this.execute(actor, project)
    const out: ProjectPrincipleText[] = []
    for (const item of items) {
      const { artifact, versions } = await this.reader.visible(actor, item.code)
      const version =
        versions.find((v) => v.versionNo === artifact.snapshot.approvedVersionNo) ?? versions.at(-1)
      if (!version) continue
      const parsed = parseAnyBody(version.bodySchema, version.body)
      const response = parsed.schema === PRINCIPLE_SCHEMA ? responseOf(parsed.body) : null
      out.push({
        ...item,
        statement: parsed.body.statement,
        goal: response?.goal ?? '',
        strategies: response?.strategies.map((s) => s.title).filter(Boolean) ?? [],
        detail: {
          strategies: response?.strategies.map((s) => joined(s.title, s.detail)).filter(Boolean) ?? [],
          tasks: response?.tasks.map((s) => joined(s.title, s.detail)).filter(Boolean) ?? [],
          risks: response?.risks.map((s) => joined(s.risk, s.mitigation)).filter(Boolean) ?? [],
        },
      })
    }
    return out
  }
}
