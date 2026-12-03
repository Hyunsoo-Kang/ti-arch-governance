import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { VERSION_STATUSES } from '../../../artifacts/index.js'
import { PROBLEM_TYPES as READINESS_PROBLEM_TYPES } from '../../domain/readiness.js'

export const SCOPE_DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')
export const STATUSES = VERSION_STATUSES
export const PROBLEM_TYPES = READINESS_PROBLEM_TYPES
