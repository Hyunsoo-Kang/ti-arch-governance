import { type INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common'
import { apiReference } from '@scalar/nestjs-api-reference'
import cookieParser from 'cookie-parser'
import type { NextFunction, Request, Response } from 'express'
import { SESSION_COOKIE, SessionService } from './modules/auth/index.js'
import { createRootLogger, PinoNestLogger } from './shared/logging/logger.js'
import openApiDocument from './openapi.json' with { type: 'json' }
import { API_PREFIX } from './shared/http/openapi.js'
import { VALIDATION_OPTIONS } from './shared/http/valid-body.js'
import { ProblemFilter } from './shared/problem/problem.filter.js'

export function configureApp(app: INestApplication): void {
  // 루트(/)만 접두사 밖 — 배포 주소 자체를 열면 서비스 안내가 보이게(HealthController.root)
  app.setGlobalPrefix(API_PREFIX, { exclude: [{ path: '/', method: RequestMethod.GET }] })
  app.use(cookieParser())
  app.useGlobalPipes(new ValidationPipe(VALIDATION_OPTIONS))
  app.useGlobalFilters(new ProblemFilter())
}

export function mountDocs(app: INestApplication, { requireSession }: { requireSession: boolean }): void {
  const sessions = app.get(SessionService)
  const reference = apiReference({ content: openApiDocument, theme: 'default' })
  const gate = (req: Request, res: Response, next: NextFunction): void => {
    if (!requireSession) {
      next()
      return
    }
    const token: unknown = (req.cookies as Record<string, unknown>)[SESSION_COOKIE]
    if (typeof token !== 'string') {
      res
        .status(401)
        .type('application/problem+json')
        .send({ type: '/problems/unauthenticated', title: '로그인이 필요합니다', status: 401 })
      return
    }
    sessions.resolve(token, true).then((session) => {
      if (session) next()
      else
        res
          .status(401)
          .type('application/problem+json')
          .send({ type: '/problems/unauthenticated', title: '로그인이 필요합니다', status: 401 })
    }, next)
  }
  app.use(`/${API_PREFIX}/docs`, gate, reference)
}

export function appLogger(): PinoNestLogger {
  return new PinoNestLogger(createRootLogger())
}
