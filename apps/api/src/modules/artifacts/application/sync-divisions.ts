import type { Subject } from '../../../shared/authz/index.js'
import { type DocumentScope, unionClients, unionDivisions } from '../../../shared/scope/document-scope.js'
import { isOpenVersion } from '../domain/version-status.js'
import type { ArtifactKernel } from './artifact-kernel.service.js'
import type { ArtifactReader } from './artifact-reader.js'

/**
 * 산출물 부문·고객사(053)를 승인본·열린 초안 범위의 합집합으로 맞춘다(ADR-0019). 본문 판이 유형마다 달라
 * 범위 읽기만 호출 모듈이 넘긴다 — 합치는 규칙은 원칙·기준선·ADR이 같은 이유로 함께 바뀐다.
 */
export async function syncDivisions(
  reader: ArtifactReader,
  kernel: ArtifactKernel,
  actor: Subject,
  code: string,
  scopeOf: (body: unknown) => DocumentScope,
): Promise<void> {
  const { artifact } = await reader.visible(actor, code)
  const open = artifact.versions.filter(isOpenVersion)
  const scopes = [artifact.approved, ...open].flatMap((v) => (v ? [scopeOf(v.body)] : []))
  await kernel.setDivisions(actor, code, unionDivisions(scopes))
  await kernel.setClients(actor, code, unionClients(scopes))
}
