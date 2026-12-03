import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { VERSION_STATUSES } from '../../../artifacts/index.js'
import { ADR_PROBLEM_TYPES } from '../../domain/readiness.js'

export const SCOPE_DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')
export const STATUSES = VERSION_STATUSES
export const LIST_STATUSES = [...STATUSES, 'proposal'] as const
export const DISPLAY_STATUSES = [...STATUSES, 'proposal', 'superseded_by'] as const
export const PROBLEM_TYPES = ADR_PROBLEM_TYPES
