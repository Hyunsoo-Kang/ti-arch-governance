import type { Subject } from '../../modules/auth/domain/subject'

declare global {
  namespace Express {
    interface Request {
      subject?: Subject
      sessionId?: string
    }
  }
}

export {}
