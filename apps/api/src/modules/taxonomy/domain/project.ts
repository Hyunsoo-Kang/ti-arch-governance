import { invalidField } from '../../../shared/errors/domain-error.js'
import { ISO_DAY } from '../../../shared/time/date.js'

/** data-model Project.code: 영문 대문자·숫자·하이픈 2~20자, 부문 안에서 고유 */
export const PROJECT_CODE = /^[A-Z0-9][A-Z0-9-]{1,19}$/
/** data-model Project.name */
export const PROJECT_NAME_MAX = 80
/** data-model Project.description */
export const PROJECT_DESCRIPTION_MAX = 500

export type ProjectStatus = 'active' | 'closed'

/** 012 프로젝트 단계(spec FR-001). 순서가 진행 방향이다 */
export const PROJECT_PHASES = [
  'planning',
  'analysis',
  'design',
  'build',
  'test',
  'transition',
  'operation',
] as const
export type ProjectPhase = (typeof PROJECT_PHASES)[number]

/** data-model ProjectGatePlan: 게이트 수만큼이면 충분하다 */
export const PROJECT_GATE_PLAN_MAX = 20

export function checkProjectCode(code: string): string {
  const value = code.trim().toUpperCase()
  if (!PROJECT_CODE.test(value))
    throw invalidField(
      'code',
      '프로젝트 코드는 영문 대문자·숫자·하이픈 2~20자이고 하이픈으로 시작하지 않습니다',
    )
  return value
}

export function checkProjectName(name: string): string {
  const value = name.trim().replace(/\s+/g, ' ')
  if (value.length < 1 || value.length > PROJECT_NAME_MAX)
    throw invalidField('name', `프로젝트 이름은 1~${PROJECT_NAME_MAX}자입니다`)
  return value
}

export function checkProjectDescription(description: string | null): string | null {
  const value = description?.trim() ?? ''
  if (value.length > PROJECT_DESCRIPTION_MAX)
    throw invalidField('description', `설명은 ${PROJECT_DESCRIPTION_MAX}자 이하입니다`)
  return value || null
}

/** 날짜(KST 날짜 단위, YYYY-MM-DD) → UTC 자정 Date. 실제 달력에 없는 날짜는 거부 */
export function parseProjectDate(field: string, value: string | null): Date | null {
  if (value === null || value === '') return null
  if (!ISO_DAY.test(value)) throw invalidField(field, '날짜는 YYYY-MM-DD 형식입니다')
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    throw invalidField(field, '없는 날짜입니다')
  return date
}

/** data-model Project.ends_on: 시작일보다 앞설 수 없다 */
export function checkProjectPeriod(startsOn: Date | null, endsOn: Date | null): void {
  if (startsOn && endsOn && endsOn < startsOn) throw invalidField('endsOn', '종료일은 시작일 이후여야 합니다')
}

/** 화면·인용용 표시: `{부문}/{코드}` */
export const projectKey = (divisionCode: string, code: string): string => `${divisionCode}/${code}`

export function parseProjectKey(key: string): { divisionCode: string; code: string } | null {
  const [divisionCode, code, ...rest] = key.split('/')
  if (!divisionCode || !code || rest.length > 0) return null
  return { divisionCode, code }
}

/** 자동 코드의 앞부분: 부문-연도-. 예 FIN-2026- */
export const autoCodePrefix = (divisionCode: string, year: string): string => `${divisionCode}-${year}-`

/**
 * 그 부문·연도에서 다음 일련번호 코드. 같은 앞부분을 쓴 코드 중 가장 큰 번호 + 1(3자리, 넘치면 그대로 늘어남).
 * 손으로 붙인 다른 모양의 코드는 무시한다
 */
export function nextProjectCode(divisionCode: string, year: string, existing: readonly string[]): string {
  const prefix = autoCodePrefix(divisionCode, year)
  const used = existing
    .filter((code) => code.startsWith(prefix))
    .map((code) => code.slice(prefix.length))
    .filter((rest) => /^\d+$/.test(rest))
    .map(Number)
  const next = (used.length ? Math.max(...used) : 0) + 1
  return `${prefix}${String(next).padStart(3, '0')}`
}
