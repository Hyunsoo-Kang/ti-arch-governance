import type { Subject } from '../authz/subject.js'

declare global {
  namespace Express {
    interface Request {
      subject?: Subject
      sessionId?: string
    }
  }
}

export {}
