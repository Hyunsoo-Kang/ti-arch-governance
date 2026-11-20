import type { Subject } from '../../../shared/authz/index.js'

export const SUBJECT_READER = Symbol('SUBJECT_READER')

export interface SubjectReader {
  load(userId: string): Promise<Subject | null>
}
