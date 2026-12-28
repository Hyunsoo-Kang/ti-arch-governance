import { randomUUID } from 'node:crypto'
import type { Prisma } from '../../src/generated/prisma/client.js'
import { normalizeTechName } from '../../src/modules/taxonomy/domain/technology.js'
import {
  type AssessmentFixture,
  ASSESSMENTS,
  type CatalogFixture,
  NOISE,
  type ReviewFixture,
  REVIEWS,
  SYSTEMS,
  TARGETS,
  TECHNOLOGIES,
} from '../fixtures/advisor/search-corpus.js'
import { divisionId, ownerDb } from './db.js'

const AT = new Date('2026-06-01T00:00:00Z')
const STAGES = [{ order: 1, name: 'TA 검토', area: 'TA' }]
const named = <T extends { name: string; aliases: string[] }>(row: T) => ({
  ...row,
  normalizedName: normalizeTechName(row.name),
  normalizedAliases: row.aliases.map(normalizeTechName),
})

interface Approved {
  code: string
  type: 'PRN' | 'BSL' | 'ADR' | 'REV' | 'CMP'
  division: string
  title: string
  text: string
  body: Prisma.InputJsonValue
}

/** 승인본 하나를 바로 넣는다(결재 흐름은 다른 시험이 본다). 문서 수가 많아 API로 만들면 오래 걸린다 */
export async function insertApproved(userId: string, doc: Approved) {
  const text = `${doc.title}\n${doc.text}`
  return ownerDb().artifact.create({
    data: {
      code: doc.code,
      type: doc.type,
      authorId: userId,
      ownerId: userId,
      latestVersionNo: 1,
      approvedVersionNo: 1,
      searchTitle: doc.title,
      approvedTitle: doc.title,
      searchText: text,
      approvedText: text,
      divisions: { create: { divisionId: await divisionId(doc.division) } },
      versions: {
        create: {
          versionNo: 1,
          status: 'approved',
          title: doc.title,
          summary: '',
          body: doc.body,
          bodySchema: 'test',
          approvedBy: userId,
          approvedAt: AT,
          createdBy: userId,
        },
      },
    },
    include: { versions: true },
  })
}

/** 문서 key → 인용. 정답을 먼저, 흔한 낱말만 맞는 문서를 나중에(더 최근으로) 넣는다 */
export async function insertCorpus(userId: string): Promise<Map<string, string>> {
  const db = ownerDb()
  const fin = await divisionId('FIN')
  const category = await db.taxonomyTerm.findFirstOrThrow({
    where: { scheme: 'tech_category', parentId: { not: null } },
  })
  for (const t of TECHNOLOGIES)
    await db.technology.create({ data: { ...named(t), defaultCategoryId: category.id, createdBy: userId } })
  const systems = new Map<string, string>()
  for (const s of SYSTEMS)
    systems.set(
      s.name,
      (await db.system.create({ data: { ...named(s), divisionId: fin, createdBy: userId } })).id,
    )
  const systemId = (name: string) => systems.get(name) ?? ''

  const citations = new Map<string, string>()
  const seq = new Map<string, number>()
  const nextCode = (type: string) => {
    const no = (seq.get(type) ?? 0) + 1
    seq.set(type, no)
    return `${type}-${String(no).padStart(4, '0')}`
  }

  const catalog = async (doc: CatalogFixture) => {
    const code = nextCode(doc.type)
    await insertApproved(userId, { ...doc, code, body: {} })
    citations.set(doc.key, `${code}@v1`)
  }
  for (const doc of TARGETS) await catalog(doc)
  for (const doc of NOISE) await catalog(doc)

  const review = await reviewWriter(userId)
  for (const r of REVIEWS) citations.set(r.key, await review(nextCode('REV'), r, systemId(r.system)))
  const assessment = await assessmentWriter(userId)
  for (const a of ASSESSMENTS) citations.set(a.key, await assessment(nextCode('CMP'), a, systemId(a.system)))
  return citations
}

async function reviewWriter(userId: string) {
  const db = ownerDb()
  const gate = await db.reviewGate.create({ data: { name: '측정 게이트', sortOrder: 1 } })
  const base = { gateId: gate.id, versionNo: 1, createdBy: userId }
  const checklist = await db.reviewChecklistVersion.create({ data: { ...base, items: [] } })
  const line = await db.reviewApprovalLineVersion.create({ data: { ...base, stages: STAGES } })
  return async (code: string, r: ReviewFixture, systemId: string) => {
    const row = await insertApproved(userId, {
      code,
      type: 'REV',
      division: 'FIN',
      title: r.title,
      text: [r.summary, ...r.notes].join('\n'),
      body: {
        summary: r.summary,
        technologyIds: [],
        links: [],
        templates: { checklistVersionId: checklist.id, approvalLineVersionId: line.id },
        answers: r.notes.map((note, i) => ({ itemNo: i + 1, answer: 'met', note, evidence: [] })),
        division: 'FIN',
      },
    })
    const cycle = await db.reviewCycle.create({
      data: { systemId, name: `차수 ${randomUUID().slice(0, 8)}`, createdBy: userId },
    })
    await db.review.create({
      data: {
        artifactId: row.id,
        systemId,
        cycleId: cycle.id,
        gateId: gate.id,
        result: 'conditional',
        resultAt: AT,
        nextFindingNo: r.findings.length + 1,
        findings: {
          create: r.findings.map((f, i) => ({
            no: i + 1,
            ...f,
            severity: 'medium' as const,
            assigneeId: userId,
            createdBy: userId,
          })),
        },
      },
    })
    return `${code}@v1`
  }
}

async function assessmentWriter(userId: string) {
  const db = ownerDb()
  const template = await db.complianceTemplate.create({ data: { name: '측정 평가표' } })
  const base = { templateId: template.id, versionNo: 1, createdBy: userId }
  const items = await db.complianceTemplateVersion.create({ data: { ...base, items: [] } })
  const line = await db.complianceApprovalLineVersion.create({ data: { ...base, stages: STAGES } })
  return async (code: string, a: AssessmentFixture, systemId: string) => {
    const row = await insertApproved(userId, {
      code,
      type: 'CMP',
      division: 'FIN',
      title: a.title,
      text: a.items.flatMap((i) => [i.self, i.judgment]).join('\n'),
      body: {
        schema: 'cmp@1',
        technologies: [],
        removedTechnologies: [],
        baselineItems: [],
        nextBaselineNo: 1,
        items: a.items.map((i) => ({
          key: i.key,
          self: { answer: 'met', note: i.self, links: [], citations: [] },
          judgment: { value: 'compliant', note: i.judgment, citations: [] },
          exception: null,
        })),
      },
    })
    await db.complianceAssessment.create({
      data: { artifactId: row.id, systemId, templateId: template.id, assessorId: userId },
    })
    await db.complianceVersion.create({
      data: {
        versionId: row.versions[0]?.id ?? '',
        templateVersionId: items.id,
        lineVersionId: line.id,
        rate: 1000,
        grade: 'compliant',
        counts: {},
        approvedAt: AT,
      },
    })
    return `${code}@v1`
  }
}
