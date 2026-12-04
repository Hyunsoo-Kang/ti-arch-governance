import { describe, expect, it, vi } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Artifact } from './artifact.js'

const now = new Date('2026-11-20T00:00:00Z')
const content = { title: '클라우드 우선', summary: '요약', body: { text: 'v1' }, bodySchema: 'principle@1' }
const pass = { policy: () => undefined, rule: () => undefined }

function created() {
  return Artifact.create(
    {
      code: 'PRN-AA-0001',
      type: 'PRN',
      architectArea: 'AA',
      divisionCodes: ['COMMON'],
      authorId: 'author',
      ownerId: 'owner',
      ...content,
    },
    now,
  )
}

function approve(artifact: Artifact, versionNo: number) {
  artifact.transition(versionNo, 'in_review', { actorId: 'author', references: [], guards: pass }, now)
  artifact.transition(versionNo, 'approved', { actorId: 'architect', references: [], guards: pass }, now)
}

const codeOf = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : String(error)
  }
}

describe('산출물 Aggregate', () => {
  it('v1 초안으로 만들어진다', () => {
    const artifact = created()
    expect(artifact.latest).toMatchObject({ versionNo: 1, status: 'draft', title: '클라우드 우선' })
    expect(artifact.snapshot).toMatchObject({
      latestVersionNo: 1,
      approvedVersionNo: null,
      lifecycle: 'active',
    })
    expect(codeOf(() => created().editDraft(1, 0, { title: '' }))).toBe('validation')
  })

  it('잠금 버전이 다르면 초안 저장을 거부한다(FR-025)', () => {
    const artifact = created()
    artifact.editDraft(1, 0, { title: '바뀐 제목' })
    expect(artifact.latest.title).toBe('바뀐 제목')
    expect(codeOf(() => artifact.editDraft(1, 5, { title: 'x' }))).toBe('conflict')
  })

  it('승인된 본문은 상태와 관계없이 바꿀 수 없고 수정은 새 초안으로 한다(FR-020)', () => {
    const artifact = created()
    approve(artifact, 1)
    expect(artifact.latest.approvedAt).toEqual(now)
    expect(codeOf(() => artifact.editDraft(1, 0, { title: '오탈자' }))).toBe('immutable-version')
    const { draft } = artifact.revise('author', now)
    expect(draft).toMatchObject({ versionNo: 2, status: 'draft', title: '클라우드 우선' })
    artifact.deprecate()
    expect(codeOf(() => artifact.editDraft(1, 0, { title: 'x' }))).toBe('conflict')
  })

  it('반려본을 고치면 초안으로 다시 열리고, 승인본 없이는 개정할 수 없다', () => {
    const artifact = created()
    expect(codeOf(() => artifact.revise('author', now))).toBe('conflict')
    artifact.transition(1, 'in_review', { actorId: 'author', references: [], guards: pass }, now)
    expect(codeOf(() => artifact.editDraft(1, artifact.latest.lock, { title: 'x' }))).toBe('conflict')
    artifact.transition(1, 'rejected', { actorId: 'architect', references: [], guards: pass }, now)
    expect(artifact.editDraft(1, artifact.latest.lock, { title: '고친 제목' })).toBe(true)
    expect(artifact.latest).toMatchObject({ status: 'draft', title: '고친 제목' })
    expect(artifact.editDraft(1, artifact.latest.lock, { title: '또 고침' })).toBe(false)
  })

  it('열린 초안은 하나뿐이라 다시 개정하면 같은 초안을 돌려준다', () => {
    const artifact = created()
    approve(artifact, 1)
    const first = artifact.revise('author', now).draft
    expect(artifact.revise('author', now).draft).toBe(first)
    expect(artifact.versions).toHaveLength(2)
  })

  it('새 버전이 승인되면 이전 승인은 대체되고 대체 관계를 기록한다', () => {
    const artifact = created()
    approve(artifact, 1)
    artifact.pullEvents()
    artifact.revise('author', now)
    approve(artifact, 2)
    expect(artifact.version(1).status).toBe('superseded')
    expect(artifact.version(2)).toMatchObject({
      status: 'approved',
      supersedesVersionId: artifact.version(1).id,
    })
    expect(artifact.snapshot.approvedVersionNo).toBe(2)
    expect(artifact.pullEvents()).toEqual([
      expect.objectContaining({ type: 'ArtifactVersionApproved', versionNo: 2, previousVersionNo: 1 }),
    ])
  })

  it('커널 불변 규칙 → 권한 정책 → 영역 규칙 순서로 검사한다', () => {
    const order: string[] = []
    const guards = {
      policy: vi.fn(() => order.push('policy')),
      rule: vi.fn(() => order.push('rule')),
    }
    const artifact = created()
    expect(
      codeOf(() => artifact.transition(1, 'superseded', { actorId: 'a', references: [], guards }, now)),
    ).toBe('conflict')
    expect(guards.policy).not.toHaveBeenCalled()
    artifact.transition(1, 'in_review', { actorId: 'a', references: [], guards }, now)
    expect(order).toEqual(['policy', 'rule'])

    const denied = {
      policy: () => {
        throw new DomainError('forbidden', 'x')
      },
      rule: vi.fn(),
    }
    expect(
      codeOf(() => artifact.transition(1, 'approved', { actorId: 'a', references: [], guards: denied }, now)),
    ).toBe('forbidden')
    expect(denied.rule).not.toHaveBeenCalled()
    expect(artifact.latest.status).toBe('in_review')
  })

  it('폐기·대체된 대상을 참조하면 승인할 수 없다(FR-023)', () => {
    const artifact = created()
    artifact.transition(1, 'in_review', { actorId: 'a', references: [], guards: pass }, now)
    const references = [{ lifecycle: 'active' as const, status: 'superseded' as const }]
    expect(
      codeOf(() => artifact.transition(1, 'approved', { actorId: 'a', references, guards: pass }, now)),
    ).toBe('invalid-reference')
  })

  it('재검토 표시는 상태를 바꾸지 않는다', () => {
    const artifact = created()
    approve(artifact, 1)
    expect(artifact.markNeedsReview(1, now)).toBe(true)
    expect(artifact.markNeedsReview(1, now)).toBe(false)
    expect(artifact.version(1)).toMatchObject({ status: 'approved', needsReviewSince: now })
    expect(artifact.clearNeedsReview(1)).toBe(true)
    expect(artifact.version(1)).toMatchObject({ status: 'approved', needsReviewSince: null })
  })

  it('폐기하면 승인 버전도 폐기되고 더 바꿀 수 없다', () => {
    const artifact = created()
    approve(artifact, 1)
    artifact.pullEvents()
    artifact.deprecate()
    expect(artifact.snapshot.lifecycle).toBe('deprecated')
    expect(artifact.version(1).status).toBe('deprecated')
    expect(artifact.pullEvents()).toEqual([expect.objectContaining({ type: 'ArtifactDeprecated' })])
    expect(codeOf(() => artifact.revise('author', now))).toBe('conflict')
    expect(codeOf(() => artifact.deprecate())).toBe('conflict')
  })

  it('승인된 버전의 상태는 직접 바꿀 수 없다', () => {
    const artifact = created()
    approve(artifact, 1)
    expect(
      codeOf(() => artifact.transition(1, 'draft', { actorId: 'a', references: [], guards: pass }, now)),
    ).toBe('conflict')
  })

  describe('사업부문 집합 (ADR-0019)', () => {
    it('부문은 하나 이상이고 중복은 하나로 합친다', () => {
      const artifact = created()
      artifact.setDivisions(['FIN', 'AIR', 'FIN'])
      expect(artifact.snapshot.divisionCodes).toEqual(['AIR', 'FIN'])
      expect(codeOf(() => artifact.setDivisions([]))).toBe('validation')
    })

    it('전사 공통은 다른 부문과 함께 쓸 수 없다', () => {
      const artifact = created()
      expect(codeOf(() => artifact.setDivisions(['COMMON', 'FIN']))).toBe('validation')
      artifact.setDivisions(['COMMON'])
      expect(artifact.snapshot.divisionCodes).toEqual(['COMMON'])
    })

    it('부문이 바뀌었을 때만 저장 대상이 된다', () => {
      const artifact = created()
      artifact.setDivisions(['COMMON'])
      expect(artifact.divisionsChanged).toBe(false)
      artifact.setDivisions(['FIN'])
      expect(artifact.divisionsChanged).toBe(true)
    })
  })
})
