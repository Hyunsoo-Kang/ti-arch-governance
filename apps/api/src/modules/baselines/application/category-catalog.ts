import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { formatSpec, type SpecValue } from '../../../shared/spec/spec-field.js'

/** 항목이 속한 소분류와 그 대분류 */
export interface CategoryRef {
  id: string
  scheme: string
  code: string
  label: string
  active: boolean
  parent: { id: string; code: string; label: string } | null
}

export interface SpecView extends SpecValue {
  /** 짧은 표시(예: `vCPU ≥ 4`) */
  display: string
}

export interface Catalog {
  /**
   * 항목 카테고리를 소분류로 해석한다(FR-037). 예전 한 단계 카테고리(상위 없음)를 가리키면 기술의 기본 소분류로 보인다.
   */
  resolve(categoryId: string, technologyDefaultCategoryId: string | null | undefined): CategoryRef
  /** 대분류·소분류 정렬 키(기준표·표 묶음 순서) */
  order(categoryId: string): [number, number]
}

interface Row {
  id: string
  scheme: string
  code: string
  label: string
  active: boolean
  sortOrder: number
  parentId: string | null
}

export function specViews(specs: readonly SpecValue[]): SpecView[] {
  return specs.map((spec) => ({ ...spec, display: formatSpec(spec) }))
}

@Injectable()
export class CategoryCatalog {
  constructor(@Inject(Database) private readonly db: Database) {}

  async load(): Promise<Catalog> {
    const rows: Row[] = await this.db.client.taxonomyTerm.findMany({
      where: { scheme: 'tech_category' },
      select: {
        id: true,
        scheme: true,
        code: true,
        label: true,
        active: true,
        sortOrder: true,
        parentId: true,
      },
    })
    const byId = new Map(rows.map((r) => [r.id, r]))
    const ref = (row: Row): CategoryRef => {
      const parent = row.parentId ? byId.get(row.parentId) : undefined
      return {
        id: row.id,
        scheme: row.scheme,
        code: row.code,
        label: row.label,
        active: row.active,
        parent: parent ? { id: parent.id, code: parent.code, label: parent.label } : null,
      }
    }
    return {
      resolve(categoryId, technologyDefaultCategoryId) {
        const own = byId.get(categoryId)
        if (own?.parentId) return ref(own)
        const fallback = technologyDefaultCategoryId ? byId.get(technologyDefaultCategoryId) : undefined
        if (fallback?.parentId) return ref(fallback)
        if (own) return ref(own)
        return { id: categoryId, scheme: 'tech_category', code: '', label: '', active: false, parent: null }
      },
      order(categoryId) {
        const row = byId.get(categoryId)
        const parent = row?.parentId ? byId.get(row.parentId) : undefined
        return parent ? [parent.sortOrder, row?.sortOrder ?? 0] : [row?.sortOrder ?? 999, -1]
      },
    }
  }
}
