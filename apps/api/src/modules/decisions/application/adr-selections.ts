import { Inject, Injectable } from '@nestjs/common'
import { invalidField } from '../../../shared/errors/domain-error.js'
import { SystemService, TechnologyService } from '../../taxonomy/index.js'
import { SYSTEMS_MAX, TECHNOLOGIES_MAX } from '../domain/adr-body.js'

interface Catalog {
  field: string
  max: number
  tooMany: string
  unknown: string
  retired: string
}

const TECHNOLOGIES: Catalog = {
  field: 'technologyIds',
  max: TECHNOLOGIES_MAX,
  tooMany: `관련 기술은 ${TECHNOLOGIES_MAX}개까지입니다`,
  unknown: '기술 목록에 없는 기술입니다',
  retired: '사용 중지된 기술은 새로 고를 수 없습니다',
}

const SYSTEMS: Catalog = {
  field: 'systemIds',
  max: SYSTEMS_MAX,
  tooMany: `대상 시스템은 ${SYSTEMS_MAX}개까지입니다`,
  unknown: '시스템 목록에 없는 시스템입니다',
  retired: '사용 중지된 시스템은 새로 고를 수 없습니다',
}

type Resolved = ReadonlyMap<string, { id: string; active: boolean }>

/** data-model adr@1.technologyIds·systemIds: 병합 해석, 새로 고르는 사용 중지 항목은 거부, 중복 제거 */
@Injectable()
export class AdrSelections {
  constructor(
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(SystemService) private readonly systems: SystemService,
  ) {}

  async technologyIds(ids: readonly string[], before: readonly string[]): Promise<string[]> {
    const unique = uniqueWithin(ids, TECHNOLOGIES)
    return pick(unique, before, await this.technologies.resolve(unique), TECHNOLOGIES)
  }

  async systemIds(ids: readonly string[], before: readonly string[]): Promise<string[]> {
    const unique = uniqueWithin(ids, SYSTEMS)
    return pick(unique, before, await this.systems.resolve(unique), SYSTEMS)
  }
}

function uniqueWithin(ids: readonly string[], catalog: Catalog): string[] {
  const unique = [...new Set(ids)]
  if (unique.length > catalog.max) throw invalidField(catalog.field, catalog.tooMany)
  return unique
}

function pick(
  unique: readonly string[],
  before: readonly string[],
  resolved: Resolved,
  catalog: Catalog,
): string[] {
  const result: string[] = []
  unique.forEach((id, i) => {
    const entry = resolved.get(id)
    if (!entry) throw invalidField(`${catalog.field}.${i}`, catalog.unknown)
    if (!entry.active && !before.includes(id) && !before.includes(entry.id))
      throw invalidField(`${catalog.field}.${i}`, catalog.retired)
    if (!result.includes(entry.id)) result.push(entry.id)
  })
  return result
}
