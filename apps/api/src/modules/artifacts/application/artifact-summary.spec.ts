import { describe, expect, it } from 'vitest'
import type { Subject } from '../../../shared/authz/index.js'
import { type ArtifactSummarySource, summarizeArtifact } from './artifact-summary.js'

const at = new Date('2026-11-01T00:00:00Z')

const version = (versionNo: number, approved: boolean, title: string) => ({
  id: `v${versionNo}`,
  versionNo,
  status: approved ? ('approved' as const) : ('draft' as const),
  title,
  approvedAt: approved ? at : null,
  needsReviewSince: null,
  createdAt: at,
  updatedAt: at,
  participantIds: [],
})

const source: ArtifactSummarySource = {
  id: 'a1',
  code: 'PRN-0001',
  type: 'PRN',
  architectArea: null,
  authorId: 'author',
  ownerId: 'author',
  lifecycle: 'active',
  approvedVersionNo: 1,
  projectId: null,
  createdAt: at,
  updatedAt: at,
  divisions: [{ id: 'd0', code: 'COMMON', name: '공통' }],
  terms: [
    { id: 't2', scheme: 's', code: 'B', label: '나', active: true, sortOrder: 2 },
    { id: 't1', scheme: 's', code: 'A', label: '가', active: true, sortOrder: 1 },
  ],
  tags: [
    { id: 'g2', name: 'zeta' },
    { id: 'g1', name: 'alpha' },
  ],
  project: null,
  versions: [version(1, true, '승인본'), version(2, false, '개정 초안')],
}

const subject = (userId: string): Subject => ({ userId, active: true, assignments: [] })

describe('summarizeArtifact', () => {
  it('볼 수 있는 마지막 버전으로 요약한다: 다른 사람은 승인본만', () => {
    const view = summarizeArtifact(subject('stranger'), source)
    expect(view).toMatchObject({
      title: '승인본',
      latestVersionNo: 1,
      approvedVersionNo: 1,
      status: 'approved',
    })
  })

  it('작성자는 초안까지 본다', () => {
    const view = summarizeArtifact(subject('author'), source)
    expect(view).toMatchObject({ title: '개정 초안', latestVersionNo: 2, approvedVersionNo: 1 })
  })

  it('분류어는 정렬 순서로(정렬 키는 빼고), 태그는 이름순으로 낸다', () => {
    const view = summarizeArtifact(subject('stranger'), source)
    expect(view?.terms.map((t) => t.code)).toEqual(['A', 'B'])
    expect(view?.terms[0]).not.toHaveProperty('sortOrder')
    expect(view?.tags.map((t) => t.name)).toEqual(['alpha', 'zeta'])
  })

  it('볼 수 있는 버전이 없으면 null', () => {
    const drafts = { ...source, approvedVersionNo: null, versions: [version(1, false, '초안')] }
    expect(summarizeArtifact(subject('stranger'), drafts)).toBeNull()
  })
})
