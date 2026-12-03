import { Inject, Injectable } from '@nestjs/common'
import { invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { normalizeSpecs, readTemplate } from '../../../shared/spec/spec-field.js'
import { type ResolvedTechnology, TechnologyService } from '../../taxonomy/index.js'
import {
  type BaselineBody,
  type BaselineItem,
  checkItemShape,
  type CheckedItem,
  type ItemInput,
} from '../domain/baseline-body.js'

interface CategoryRow {
  id: string
  active: boolean
  parentId: string | null
  specTemplate: unknown
}

/**
 * 항목 형식과 대상 확인(data-model Item.technologyId·Item.categoryId).
 * 기술은 병합을 해석한 최종 기술로 정리하고, 새로 쓰는 사용 중지 기술·카테고리는 거부한다.
 */
@Injectable()
export class BaselineItemChecks {
  constructor(
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(Database) private readonly db: Database,
  ) {}

  async check(items: readonly ItemInput[], current: BaselineBody): Promise<CheckedItem[]> {
    const shaped = items.map((item, index) => checkItemShape(item, index))
    const resolved = await this.technologies.resolve(shaped.map((i) => i.technologyId))
    const previous = new Map(current.items.map((i) => [i.no, i]))
    const categories = await this.categories(shaped.map((i) => i.categoryId))
    return shaped.map((item, index) => {
      const before = item.no !== undefined ? previous.get(item.no) : undefined
      const field = `items.${index}`
      const technologyId = checkTechnology(item, before, resolved.get(item.technologyId), field)
      const category = checkCategory(item, before, categories.get(item.categoryId), field)
      const { specs: specInputs, ...rest } = item
      const specs = normalizeSpecs(specInputs ?? [], readTemplate(category.specTemplate), field)
      return { ...rest, technologyId, specs }
    })
  }

  private async categories(ids: readonly string[]): Promise<Map<string, CategoryRow>> {
    const rows = await this.db.client.taxonomyTerm.findMany({
      where: { id: { in: [...new Set(ids)] }, scheme: 'tech_category' },
      select: { id: true, active: true, parentId: true, specTemplate: true },
    })
    return new Map(rows.map((t) => [t.id, t]))
  }
}

function checkTechnology(
  item: ItemInput,
  before: BaselineItem | undefined,
  tech: ResolvedTechnology | undefined,
  field: string,
): string {
  if (!tech) throw invalidField(`${field}.technologyId`, '기술 목록에 없는 기술입니다')
  if (!tech.active && before?.technologyId !== item.technologyId && before?.technologyId !== tech.id)
    throw invalidField(`${field}.technologyId`, '사용 중지된 기술은 새로 고를 수 없습니다')
  return tech.id
}

function checkCategory(
  item: ItemInput,
  before: BaselineItem | undefined,
  category: CategoryRow | undefined,
  field: string,
): CategoryRow {
  if (!category) throw invalidField(`${field}.categoryId`, '기술 카테고리가 아닙니다')
  const unchanged = before?.categoryId === item.categoryId
  if (!category.active && !unchanged)
    throw invalidField(`${field}.categoryId`, '사용 중지된 카테고리는 새로 고를 수 없습니다')
  // FR-031: 항목은 소분류만 가리킨다(예전 한 단계 카테고리는 그대로 둘 때만 허용)
  if (category.parentId === null && !unchanged)
    throw invalidField(`${field}.categoryId`, '대분류가 아니라 소분류를 골라 주세요')
  return category
}
