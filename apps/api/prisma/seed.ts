import { existsSync } from 'node:fs'
import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'
import { DIVISIONS } from './divisions.js'
import { ORG_UNITS } from './org.js'
import { LEGACY_DEFAULTS, seedTechCategories, TAXONOMY_TERMS } from './taxonomy.js'
import { RELATIONS, TECHNOLOGIES } from './technologies.js'

/** 사람이 아닌 초기값 등록자 */
const SYSTEM_USER = '00000000-0000-0000-0000-000000000000'
const normalize = (name: string) => name.toLowerCase().replace(/[\s.-]+/g, '')

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

async function main(): Promise<void> {
  const url = process.env['MIGRATION_DATABASE_URL']
  if (!url) throw new Error('MIGRATION_DATABASE_URL이 필요하다')
  const prisma = createPrismaClient(url)
  try {
    for (const division of DIVISIONS) {
      await prisma.division.upsert({
        where: { code: division.code },
        update: { name: division.name, sortOrder: division.sortOrder },
        create: division,
      })
    }
    for (const [unitOrder, unit] of ORG_UNITS.entries()) {
      const saved = await prisma.orgUnit.upsert({
        where: { code: unit.code },
        update: { name: unit.name, sortOrder: unitOrder },
        create: { code: unit.code, name: unit.name, sortOrder: unitOrder },
      })
      for (const [teamOrder, team] of unit.teams.entries()) {
        await prisma.team.upsert({
          where: { code: team.code },
          update: { name: team.name, orgUnitId: saved.id, sortOrder: teamOrder },
          create: { code: team.code, name: team.name, orgUnitId: saved.id, sortOrder: teamOrder },
        })
      }
    }
    for (const term of TAXONOMY_TERMS) {
      await prisma.taxonomyTerm.upsert({
        where: { scheme_code: { scheme: term.scheme, code: term.code } },
        update: {},
        create: term,
      })
    }
    const categories = await seedTechCategories(prisma)
    const leafIds = new Set(
      (
        await prisma.taxonomyTerm.findMany({
          where: { scheme: 'tech_category', parentId: { not: null } },
          select: { id: true },
        })
      ).map((t) => t.id),
    )
    for (const tech of TECHNOLOGIES) {
      const categoryId = categories.get(tech.category)
      if (!categoryId) throw new Error(`없는 소분류: ${tech.category}`)
      const aliases = [...(tech.aliases ?? [])]
      const existing = await prisma.technology.findUnique({ where: { normalizedName: normalize(tech.name) } })
      if (existing) {
        // 예전 한 단계 카테고리를 가리키면 새 소분류로 옮긴다(관리자가 고른 소분류는 그대로)
        if (!leafIds.has(existing.defaultCategoryId))
          await prisma.technology.update({
            where: { id: existing.id },
            data: { defaultCategoryId: categoryId },
          })
        continue
      }
      const taken = await prisma.technology.findFirst({
        where: { normalizedAliases: { hasSome: [normalize(tech.name), ...aliases.map(normalize)] } },
      })
      if (taken) continue
      await prisma.technology.create({
        data: {
          name: tech.name,
          normalizedName: normalize(tech.name),
          aliases,
          normalizedAliases: aliases.map(normalize),
          defaultCategoryId: categoryId,
          createdBy: SYSTEM_USER,
        },
      })
    }
    // 목록 밖(사용자가 등록한) 기술의 예전 카테고리도 기본 소분류로 옮긴다
    for (const [legacy, sub] of Object.entries(LEGACY_DEFAULTS)) {
      const from = categories.get(legacy)
      const to = categories.get(sub)
      if (from && to && !leafIds.has(from))
        await prisma.technology.updateMany({
          where: { defaultCategoryId: from },
          data: { defaultCategoryId: to },
        })
    }
    const techIds = new Map(
      (
        await prisma.technology.findMany({ select: { id: true, normalizedName: true, mergedIntoId: true } })
      ).map((t) => [t.normalizedName, t.mergedIntoId ?? t.id]),
    )
    for (const [from, to, kind, versionNote] of RELATIONS) {
      const fromId = techIds.get(normalize(from))
      const toId = techIds.get(normalize(to))
      if (!fromId || !toId || fromId === toId) continue
      await prisma.technologyRelation.upsert({
        where: { fromId_toId_kind: { fromId, toId, kind } },
        update: {},
        create: { fromId, toId, kind, versionNote: versionNote ?? null, createdBy: SYSTEM_USER },
      })
    }
    // 조회용 항목 행: 예전 한 단계 카테고리를 기술의 기본 소분류로 옮긴다(FR-037, 승인본 본문은 그대로)
    const moved = await prisma.$executeRaw`
      UPDATE baseline_item bi SET category_id = COALESCE(m.default_category_id, t.default_category_id)
      FROM technology t
      LEFT JOIN technology m ON m.id = t.merged_into_id,
      taxonomy_term c
      WHERE bi.technology_id = t.id AND c.id = bi.category_id AND c.parent_id IS NULL`
    if (moved > 0) process.stdout.write(`항목 행 ${moved}개를 새 소분류로 옮겼다\n`)
  } finally {
    await prisma.$disconnect()
  }
}

void main()
