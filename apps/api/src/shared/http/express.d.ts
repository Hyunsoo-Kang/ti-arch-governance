import type { Subject } from '../authz/subject'

declare global {
  namespace Express {
    interface Request {
      subject?: Subject
      sessionId?: string
    }
  }
}

export {}
