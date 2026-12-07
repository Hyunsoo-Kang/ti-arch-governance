import {
  TITLE_MAX as FINDING_TITLE_MAX,
  ITEM_BODY_MAX as FINDING_BODY_MAX,
  REASON_MIN as NOTE_MIN,
  REASON_MAX as NOTE_MAX,
  EVIDENCE_LINKS_MAX,
} from '@tig/rules'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import type { Severity } from './result.js'
import { type Link, linkSchema } from './rev-body.js'
import { ISO_DAY } from '../../../shared/time/date.js'

export const FINDING_STATUSES = ['open', 'resolved', 'closed', 'accepted'] as const
export type FindingStatus = (typeof FINDING_STATUSES)[number]
export const FINDING_ACTIONS = ['resolve', 'close', 'reopen', 'accept'] as const
export type FindingAction = (typeof FINDING_ACTIONS)[number]
export type FindingEventKind = 'resolved' | 'closed' | 'reopened' | 'accepted'

/** 열림·조치함은 아직 닫히지 않은 지적사항이다 */
const OPEN_FINDING_STATUSES: ReadonlySet<FindingStatus> = new Set(['open', 'resolved'])
/** 아직 닫히지 않은 지적(해결 표시 뒤 종결을 기다리는 것 포함). 리뷰 화면·기한 알림·프로젝트 허브가 같은 규칙을 쓴다 */
export const isOpenStatus = (status: FindingStatus): boolean => OPEN_FINDING_STATUSES.has(status)

export interface FindingActor {
  isAssignee: boolean
  /** 지적한 사람 */
  isCreator: boolean
  /** 그 리뷰의 지정 결재자(어느 단계든) */
  isReviewer: boolean
}

/**
 * 지적사항 전이(FR-023): 열림 → 조치함(담당자, 조치 내용 10자 이상) → 종결(지적자·결재자),
 * 조치함 → 다시 열림(지적자·결재자, 사유), 열림·조치함 → 수용(결재자, 사유).
 */
export function transition(
  status: FindingStatus,
  action: FindingAction,
  actor: FindingActor,
  note: string | undefined,
): { status: FindingStatus; kind: FindingEventKind; note: string | null } {
  const reason = note?.trim() ?? ''
  const needNote = (message: string) => {
    if (reason.length < NOTE_MIN || reason.length > NOTE_MAX) throw invalidField('note', message)
  }
  const deny = (message: string) => new DomainError('forbidden', message)
  const conflict = () => new DomainError('conflict', '지금 상태에서는 할 수 없는 동작')
  switch (action) {
    case 'resolve':
      if (status !== 'open') throw conflict()
      if (!actor.isAssignee) throw deny('조치 담당자만 조치함으로 올릴 수 있음')
      needNote(`조치 내용을 ${NOTE_MIN}자 이상 적어 주세요`)
      return { status: 'resolved', kind: 'resolved', note: reason }
    case 'close':
      if (status !== 'resolved') throw conflict()
      if (!actor.isCreator && !actor.isReviewer) throw deny('지적한 사람이나 결재자만 종결할 수 있음')
      return { status: 'closed', kind: 'closed', note: reason || null }
    case 'reopen':
      if (status !== 'resolved') throw conflict()
      if (!actor.isCreator && !actor.isReviewer) throw deny('지적한 사람이나 결재자만 다시 열 수 있음')
      needNote(`다시 여는 사유를 ${NOTE_MIN}자 이상 적어 주세요`)
      return { status: 'open', kind: 'reopened', note: reason }
    case 'accept':
      if (!isOpenStatus(status)) throw conflict()
      if (!actor.isReviewer) throw deny('결재자만 수용으로 닫을 수 있음')
      needNote(`수용 사유를 ${NOTE_MIN}자 이상 적어 주세요`)
      return { status: 'accepted', kind: 'accepted', note: reason }
  }
}

export interface FindingInput {
  title: string
  body?: string | undefined
  severity: Severity
  dueOn?: string | null | undefined
}

export function checkFinding(input: FindingInput): {
  title: string
  body: string
  severity: Severity
  dueOn: Date | null
} {
  const title = input.title.trim()
  if (title.length === 0 || title.length > FINDING_TITLE_MAX)
    throw invalidField('title', `제목은 1~${FINDING_TITLE_MAX}자로 적어 주세요`)
  const body = input.body?.trim() ?? ''
  if (body.length > FINDING_BODY_MAX) throw invalidField('body', `내용은 ${FINDING_BODY_MAX}자까지입니다`)
  let dueOn: Date | null = null
  if (input.dueOn) {
    if (!ISO_DAY.test(input.dueOn) || Number.isNaN(Date.parse(input.dueOn)))
      throw invalidField('dueOn', '기한 날짜가 올바르지 않습니다')
    dueOn = new Date(`${input.dueOn}T00:00:00.000Z`)
  }
  return { title, body, severity: input.severity, dueOn }
}

/** 조치 증빙 링크(FR-023): 조치함으로 올릴 때만 받고 5개까지. 다른 전이에 딸려 온 링크는 버린다 */
export function checkFindingEvidence(
  action: FindingAction,
  evidence: readonly unknown[] | undefined,
): Link[] {
  if (action !== 'resolve') return []
  const list = evidence ?? []
  if (list.length > EVIDENCE_LINKS_MAX)
    throw invalidField('evidence', `증빙 링크는 ${EVIDENCE_LINKS_MAX}개까지입니다`)
  return list.map((l, i) => {
    const parsed = linkSchema.safeParse(l)
    if (!parsed.success) throw invalidField(`evidence.${i}`, '링크 이름과 http(s) 주소를 확인해 주세요')
    return parsed.data
  })
}

export { FINDING_TITLE_MAX, FINDING_BODY_MAX }
