import { type INestApplication, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { apiReference } from '@scalar/nestjs-api-reference'
import cookieParser from 'cookie-parser'
import type { NextFunction, Request, Response } from 'express'
import { AppModule } from './app.module'
import { SESSION_COOKIE, SessionService } from './modules/auth/index'
import { createRootLogger, PinoNestLogger } from './shared/logging/logger'
import { API_PREFIX, buildOpenApiDocument } from './shared/http/openapi'
import { ProblemFilter } from './shared/problem/problem.filter'
import { validationExceptionFactory } from './shared/problem/validation'

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX)
  app.use(cookieParser())
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
    }),
  )
  app.useGlobalFilters(new ProblemFilter())
}

function mountDocs(app: INestApplication, { requireSession }: { requireSession: boolean }): void {
  const sessions = app.get(SessionService)
  const reference = apiReference({ content: buildOpenApiDocument(app), theme: 'default' })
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

export async function createApp(options: { requireDocsSession?: boolean } = {}): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, {
    logger: new PinoNestLogger(createRootLogger()),
    bufferLogs: true,
  })
  configureApp(app)
  mountDocs(app, { requireSession: options.requireDocsSession ?? process.env['NODE_ENV'] === 'production' })
  return app
}
