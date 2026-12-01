import { createPrismaClient } from '../src/shared/prisma/prisma.service.js'

const USAGE = '사용법: seed:projects demo'

/**
 * 007 프로젝트 시연 데이터(멱등): 금융 부문 프로젝트 2개, 관련 시스템, 그 시스템을 대상으로 한 ADR·리뷰를 연결한다.
 * seed:reviews demo·seed:compliance demo·seed:decisions demo 뒤에 돌린다.
 */
const PROJECTS = [
  {
    code: 'NGB',
    name: '차세대 정산',
    description: '정산 배치·포인트 정산을 새 플랫폼으로 옮기는 2027년 사업',
    startsOn: '2027-01-01',
    endsOn: '2027-12-31',
    systems: ['정산 시스템', '포인트 정산', '주문 플랫폼'],
  },
  {
    code: 'PORTAL',
    name: '고객 접점 포털 개편',
    description: '고객·회원 포털을 하나의 접점으로 묶는 개편',
    startsOn: '2027-03-01',
    endsOn: null,
    systems: ['고객 포털', '회원 포털', '상품 카탈로그'],
  },
] as const

async function main(): Promise<void> {
  if (process.argv[2] !== 'demo') throw new Error(USAGE)
  if (process.env['NODE_ENV'] === 'production') throw new Error('production에서는 demo를 쓸 수 없다')
  const url = process.env['MIGRATION_DATABASE_URL']
  if (!url) throw new Error('MIGRATION_DATABASE_URL이 필요하다')
  const db = createPrismaClient(url)
  try {
    const fin = await db.division.findUniqueOrThrow({ where: { code: 'FIN' } })
    const admin = await db.user.findFirst({
      where: { assignments: { some: { role: 'admin', revokedAt: null } } },
      select: { id: true },
    })
    if (!admin) throw new Error('관리자 계정이 없습니다(seed:dev 먼저)')
    const lines: string[] = []
    for (const p of PROJECTS) {
      const systems = await db.system.findMany({
        where: { name: { in: [...p.systems] }, mergedIntoId: null },
        select: { id: true, name: true },
      })
      const fields = {
        name: p.name,
        description: p.description,
        startsOn: new Date(`${p.startsOn}T00:00:00Z`),
        endsOn: p.endsOn ? new Date(`${p.endsOn}T00:00:00Z`) : null,
      }
      const project = await db.project.upsert({
        where: { divisionId_code: { divisionId: fin.id, code: p.code } },
        update: fields,
        create: { ...fields, divisionId: fin.id, code: p.code, createdBy: admin.id },
      })
      await db.projectSystem.deleteMany({ where: { projectId: project.id } })
      await db.projectSystem.createMany({
        data: systems.map((s) => ({ projectId: project.id, systemId: s.id })),
      })
      const ids = systems.map((s) => s.id)
      const linked = await db.artifact.updateMany({
        where: {
          projectId: null,
          divisions: { some: { divisionId: fin.id } },
          OR: [
            { type: 'REV', review: { systemId: { in: ids } } },
            { type: 'ADR', versions: { some: { adrSystems: { some: { systemId: { in: ids } } } } } },
          ],
        },
        data: { projectId: project.id },
      })
      lines.push(`FIN/${p.code} ${p.name}: 시스템 ${systems.length}개, ADR·리뷰 ${linked.count}건 연결`)
    }
    console.log(lines.join('\n'))
  } finally {
    await db.$disconnect()
  }
}

await main()
