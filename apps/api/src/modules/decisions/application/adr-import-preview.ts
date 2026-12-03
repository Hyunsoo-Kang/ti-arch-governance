import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { normalizeTechName } from '../../taxonomy/index.js'
import { scopeDivisions } from '../domain/adr-body.js'
import { parseAdrWorkbook } from '../infrastructure/adr-workbook.js'
import { canStartAdr } from './adr-access.js'
import { adrCreationIsProposal } from './adr-scope.js'

type CatalogEntry = { id: string; name: string; normalizedName: string; normalizedAliases: string[] }
type Issue = { sheet?: string; address?: string; message: string }
const PREVIEW_TTL_MS = 30 * 60 * 1000
export function requireAdrImportAuthor(actor: Subject): void {
  if (!canStartAdr(actor)) throw new DomainError('forbidden', 'ADR 작성 권한 없음')
}
const divisionLabels = {
  COMMON: '전사 공통',
  FIN: '금융',
  AIR: '항공',
  LOG: '물류',
  MOB: '모빌리티',
} as const

function lookup(
  names: string[],
  catalog: CatalogEntry[],
  address: string,
  label: string,
  errors: Issue[],
): CatalogEntry[] {
  const selected = new Map<string, CatalogEntry>()
  for (const name of names) {
    const key = normalizeTechName(name)
    const matches = catalog.filter(
      (entry) => key && (entry.normalizedName === key || entry.normalizedAliases.includes(key)),
    )
    const [match] = matches
    if (matches.length !== 1 || !match) {
      errors.push({
        sheet: 'ADR',
        address,
        message: `${label} '${name}'의 활성 항목을 하나로 확인할 수 없습니다`,
      })
      continue
    }
    selected.set(match.id, match)
  }
  return [...selected.values()]
}

@Injectable()
export class AdrImportPreview {
  constructor(@Inject(Database) private readonly db: Database) {}

  async preview(actor: Subject, bytes: Uint8Array, uploadId: string) {
    requireAdrImportAuthor(actor)
    const parsed = await parseAdrWorkbook(bytes)
    const errors: Issue[] = [...parsed.issues]
    const warnings: Issue[] = []
    const select = { id: true, name: true, normalizedName: true, normalizedAliases: true } as const
    const catalogFilter = (names: string[]) => {
      const keys = [...new Set(names.map(normalizeTechName).filter(Boolean))]
      return {
        active: true,
        mergedIntoId: null,
        OR: [{ normalizedName: { in: keys } }, { normalizedAliases: { hasSome: keys } }],
      }
    }
    const [systems, technologies] = await Promise.all([
      this.db.client.system.findMany({
        where: catalogFilter(parsed.rows.flatMap((r) => r.systemNames)),
        select,
      }),
      this.db.client.technology.findMany({
        where: catalogFilter(parsed.rows.flatMap((r) => r.technologyNames)),
        select,
      }),
    ])
    const payload = []
    const items = []
    for (const row of parsed.rows) {
      const divisions = scopeDivisions(row.create.scope)
      let proposal: boolean | undefined
      try {
        proposal = adrCreationIsProposal(actor, row.create.area, divisions)
      } catch (error) {
        if (!(error instanceof DomainError) || error.code !== 'forbidden') throw error
        errors.push({
          sheet: 'ADR',
          address: `D${row.row}`,
          message: '이 영역과 범위에 ADR을 작성할 권한이 없습니다',
        })
      }
      const foundSystems = lookup(row.systemNames, systems, `E${row.row}`, '대상 시스템', errors)
      const foundTechnologies = lookup(row.technologyNames, technologies, `F${row.row}`, '관련 기술', errors)
      const draft = {
        ...row.draft,
        options: row.draft.options.map((option) => ({
          name: option.name,
          description: option.description ?? '',
          pros: [...(option.pros ?? [])],
          cons: [...(option.cons ?? [])],
        })),
        systemIds: foundSystems.map(({ id }) => id),
        technologyIds: foundTechnologies.map(({ id }) => id),
      }
      const warn = (column: string, message: string) =>
        warnings.push({ sheet: 'ADR', address: `${column}${row.row}`, message })
      if (!draft.context) warn('G', '검토 요청 전에 배경을 작성해 주세요')
      if (draft.options.length < 2) warn('I', '검토 요청 전에 대안을 두 개 이상 작성해 주세요')
      if (!draft.decision) warn('I', '검토 요청 전에 결정한 대안을 선택해 주세요')
      else if (!draft.decision.rationale) warn('J', '결정 이유를 보완해 주세요')
      if (!row.technologyNames.length) warn('F', '관련 기술이 없습니다')
      const optionIndex = draft.decision ? Number(draft.decision.optionKey.slice('index:'.length)) : -1
      payload.push({ adrKey: row.key, row: row.row, create: { ...row.create }, draft })
      items.push({
        adrKey: row.key,
        row: row.row,
        title: row.create.title,
        area: row.create.area,
        scopeLabel: divisions.map((division) => divisionLabels[division]).join(', '),
        systems: foundSystems.map(({ name }) => name),
        technologies: foundTechnologies.map(({ name }) => name),
        context: draft.context,
        drivers: draft.drivers,
        options: draft.options,
        selectedOptionName: draft.options[optionIndex]?.name ?? null,
        rationale: draft.decision?.rationale ?? '',
        consequences: draft.consequences,
        ...(proposal === undefined ? {} : { proposal }),
      })
    }
    if (errors.length || !payload.length) return { items, errors, warnings }
    const batch = await this.db.client.adrImportBatch.create({
      data: {
        createdBy: actor.userId,
        uploadId,
        templateVersion: 1,
        adrCount: payload.length,
        payload,
        expiresAt: new Date(Date.now() + PREVIEW_TTL_MS),
      },
      select: { id: true, expiresAt: true },
    })
    return { items, errors, warnings, importId: batch.id, expiresAt: batch.expiresAt.toISOString() }
  }
}
