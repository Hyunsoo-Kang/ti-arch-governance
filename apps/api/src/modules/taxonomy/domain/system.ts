import { SYSTEM_NAME_MAX } from '@tig/rules'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { checkAliases, checkMerge, normalizeTechName } from './technology.js'

/** data-model System.name */

/** 같은 시스템 판정용 값(기술 이름과 같은 규칙: 소문자, 공백·하이픈·점 제거). data-model System.normalizedName */
export const normalizeSystemName = normalizeTechName

export function checkSystemName(name: string): { name: string; normalized: string } {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  const normalized = normalizeSystemName(trimmed)
  if (trimmed.length < 1 || trimmed.length > SYSTEM_NAME_MAX || normalized.length === 0)
    throw new DomainError('validation', '시스템 이름 오류', {
      errors: [{ field: 'name', message: `시스템 이름은 1~${SYSTEM_NAME_MAX}자입니다` }],
    })
  return { name: trimmed, normalized }
}

/** data-model System.aliases·System.normalizedAliases(최대 10개, 각 60자, 이름·서로 겹치면 하나만) */
export const checkSystemAliases = checkAliases

/** data-model System.mergedIntoId: 자기 자신·이미 병합된 시스템은 병합할 수 없다(체인 없음) */
export const checkSystemMerge = checkMerge

export { SYSTEM_NAME_MAX }
