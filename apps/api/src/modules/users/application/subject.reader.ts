import type { Subject } from '../../auth/index'

export const SUBJECT_READER = Symbol('SUBJECT_READER')

export interface SubjectReader {
  load(userId: string): Promise<Subject | null>
}
