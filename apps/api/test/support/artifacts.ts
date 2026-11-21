import type { TestApp } from './app.js'
import { ArtifactKernel, type CreateArtifactInput } from '../../src/modules/artifacts/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../src/modules/users/index.js'
import type { DivisionCode, Subject } from '../../src/shared/authz/index.js'

export function kernelOf(t: TestApp): ArtifactKernel {
  return t.app.get(ArtifactKernel)
}

export async function subjectOf(t: TestApp, userId: string): Promise<Subject> {
  const subject = await t.app.get<SubjectReader>(SUBJECT_READER).load(userId)
  if (!subject) throw new Error('사용자 없음')
  return subject
}

export function draft({
  divisionCode,
  ...overrides
}: Partial<CreateArtifactInput> & Pick<CreateArtifactInput, 'type'> & { divisionCode: DivisionCode }) {
  return {
    architectArea: null,
    divisionCodes: [divisionCode],
    title: '시험 산출물',
    summary: '요약',
    body: { text: '본문' },
    bodySchema: 'test@1',
    ...overrides,
  } satisfies CreateArtifactInput
}

export async function approve(
  t: TestApp,
  author: Subject,
  reviewer: Subject,
  code: string,
  versionNo: number,
) {
  const kernel = kernelOf(t)
  await kernel.transition(author, code, versionNo, 'in_review')
  await kernel.transition(reviewer, code, versionNo, 'approved')
}

export async function errorCode(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as { code?: string }).code ?? 'other'
  }
}
