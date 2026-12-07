import {
  TITLE_MAX as ACTION_TITLE_MAX,
  ITEM_BODY_MAX as ACTION_BODY_MAX,
  REASON_MIN as NOTE_MIN,
  REASON_MAX as NOTE_MAX,
  EVIDENCE_LINKS_MAX as LINKS_MAX,
} from '@tig/rules'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { type Link, linkSchema } from './cmp-body.js'
import { ISO_DAY } from '../../../shared/time/date.js'

export const ACTION_STATUSES = ['open', 'resolved', 'closed'] as const
export type ActionStatus = (typeof ACTION_STATUSES)[number]
/** 종결 상태. DB 조회에서 열린 조치를 거를 때(`status: { not: CLOSED_ACTION }`)도 이 값을 쓴다 */
export const CLOSED_ACTION = 'closed' satisfies ActionStatus
/** 아직 종결되지 않은 시정 조치(해결 표시 뒤 종결을 기다리는 것 포함) */
export const isOpenAction = (status: ActionStatus): boolean => status !== CLOSED_ACTION
/** 기한은 KST 날짜라 KST 오늘(YYYY-MM-DD)과 문자열로 비교한다. 종결된 조치는 기한이 지나도 초과가 아니다 */
export const isOverdueAction = (status: ActionStatus, dueOn: string, today: string): boolean =>
  isOpenAction(status) && dueOn < today
export const ACTION_MOVES = ['resolve', 'close', 'reopen'] as const
export type ActionMove = (typeof ACTION_MOVES)[number]
export type ActionEventKind = 'resolved' | 'closed' | 'reopened'

export interface ActionActor {
  isAssignee: boolean
  /** 평가 담당·그 버전 결재자(종결·다시 열기, research C14) */
  isOverseer: boolean
}

/**
 * 시정 조치 전이(data-model ComplianceAction.status, FR-034):
 * 열림 → 조치함(조치 담당자, 조치 내용 10자 이상) → 종결(평가 담당·결재자),
 * 조치함·종결 → 다시 열림(평가 담당·결재자, 사유 10자 이상).
 */
export function moveAction(
  status: ActionStatus,
  move: ActionMove,
  actor: ActionActor,
  note: string | undefined,
): { status: ActionStatus; kind: ActionEventKind; note: string | null } {
  const text = note?.trim() ?? ''
  const needNote = (message: string) => {
    if (text.length < NOTE_MIN || text.length > NOTE_MAX) throw invalidField('note', message)
  }
  const deny = (message: string) => new DomainError('forbidden', message)
  const conflict = () => new DomainError('conflict', '지금 상태에서는 할 수 없는 동작')
  switch (move) {
    case 'resolve':
      if (status !== 'open') throw conflict()
      if (!actor.isAssignee) throw deny('조치 담당자만 조치함으로 올릴 수 있음')
      needNote(`조치 내용을 ${NOTE_MIN}자 이상 적어 주세요`)
      return { status: 'resolved', kind: 'resolved', note: text }
    case 'close':
      if (status !== 'resolved') throw conflict()
      if (!actor.isOverseer) throw deny('평가 담당이나 결재자만 종결할 수 있음')
      return { status: 'closed', kind: 'closed', note: text || null }
    case 'reopen':
      if (status === 'open') throw conflict()
      if (!actor.isOverseer) throw deny('평가 담당이나 결재자만 다시 열 수 있음')
      needNote(`다시 여는 사유를 ${NOTE_MIN}자 이상 적어 주세요`)
      return { status: 'open', kind: 'reopened', note: text }
  }
}

export interface ActionInput {
  title: string
  body?: string | undefined
  itemKeys: readonly string[]
  dueOn: string
}

/**
 * 시정 조치 입력(data-model ComplianceAction.title·body·itemKeys·dueOn). 관련 항목은 그 버전에서 미준수로 판정된
 * 항목이어야 한다.
 */
export function checkAction(
  input: ActionInput,
  noncompliantKeys: ReadonlySet<string>,
): { title: string; body: string; itemKeys: string[]; dueOn: string } {
  const title = input.title.trim()
  if (title.length === 0 || title.length > ACTION_TITLE_MAX)
    throw invalidField('title', `제목은 1~${ACTION_TITLE_MAX}자로 적어 주세요`)
  const body = input.body?.trim() ?? ''
  if (body.length > ACTION_BODY_MAX) throw invalidField('body', `내용은 ${ACTION_BODY_MAX}자까지입니다`)
  const itemKeys = [...new Set(input.itemKeys)]
  if (itemKeys.length === 0) throw invalidField('itemKeys', '관련 항목을 하나 이상 골라 주세요')
  const wrong = itemKeys.filter((k) => !noncompliantKeys.has(k))
  if (wrong.length > 0)
    throw invalidField('itemKeys', `미준수로 판정된 항목만 고를 수 있습니다: ${wrong.join(', ')}`)
  if (!ISO_DAY.test(input.dueOn) || Number.isNaN(Date.parse(input.dueOn)))
    throw invalidField('dueOn', '기한 날짜가 올바르지 않습니다')
  return { title, body, itemKeys, dueOn: input.dueOn }
}

/** data-model ComplianceActionEvent.links: 조치 증빙 링크 5개까지 */
export function checkActionLinks(links: readonly unknown[] | undefined): Link[] {
  const list = links ?? []
  if (list.length > LINKS_MAX) throw invalidField('links', `링크는 ${LINKS_MAX}개까지입니다`)
  return list.map((l, i) => {
    const parsed = linkSchema.safeParse(l)
    if (!parsed.success) throw invalidField(`links.${i}`, '링크 이름과 http(s) 주소를 확인해 주세요')
    return parsed.data
  })
}

/** 시정 완료(FR-036): 조치가 1건 이상이고 모두 종결이면 true. 저장하지 않고 조회할 때 계산한다 */
export function remediated(statuses: readonly ActionStatus[]): boolean {
  return statuses.length > 0 && !statuses.some(isOpenAction)
}

export { ACTION_TITLE_MAX, ACTION_BODY_MAX }
