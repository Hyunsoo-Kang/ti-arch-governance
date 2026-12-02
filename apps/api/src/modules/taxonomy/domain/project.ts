import { DomainError } from '../../../shared/errors/domain-error.js'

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

const DATE = /^\d{4}-\d{2}-\d{2}$/

const invalid = (field: string, message: string) =>
  new DomainError('validation', message, { errors: [{ field, message }] })

export function checkProjectCode(code: string): string {
  const value = code.trim().toUpperCase()
  if (!PROJECT_CODE.test(value))
    throw invalid('code', '프로젝트 코드는 영문 대문자·숫자·하이픈 2~20자이고 하이픈으로 시작하지 않습니다')
  return value
}

export function checkProjectName(name: string): string {
  const value = name.trim().replace(/\s+/g, ' ')
  if (value.length < 1 || value.length > PROJECT_NAME_MAX)
    throw invalid('name', `프로젝트 이름은 1~${PROJECT_NAME_MAX}자입니다`)
  return value
}

export function checkProjectDescription(description: string | null): string | null {
  const value = description?.trim() ?? ''
  if (value.length > PROJECT_DESCRIPTION_MAX)
    throw invalid('description', `설명은 ${PROJECT_DESCRIPTION_MAX}자 이하입니다`)
  return value || null
}

/** 날짜(KST 날짜 단위, YYYY-MM-DD) → UTC 자정 Date. 실제 달력에 없는 날짜는 거부 */
export function parseProjectDate(field: string, value: string | null): Date | null {
  if (value === null || value === '') return null
  if (!DATE.test(value)) throw invalid(field, '날짜는 YYYY-MM-DD 형식입니다')
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    throw invalid(field, '없는 날짜입니다')
  return date
}

/** data-model Project.ends_on: 시작일보다 앞설 수 없다 */
export function checkProjectPeriod(startsOn: Date | null, endsOn: Date | null): void {
  if (startsOn && endsOn && endsOn < startsOn) throw invalid('endsOn', '종료일은 시작일 이후여야 합니다')
}

export const formatProjectDate = (date: Date | null): string | null =>
  date?.toISOString().slice(0, 10) ?? null

/** 화면·인용용 표시: `{부문}/{코드}` */
export const projectKey = (divisionCode: string, code: string): string => `${divisionCode}/${code}`

export function parseProjectKey(key: string): { divisionCode: string; code: string } | null {
  const [divisionCode, code, ...rest] = key.split('/')
  if (!divisionCode || !code || rest.length > 0) return null
  return { divisionCode, code }
}
