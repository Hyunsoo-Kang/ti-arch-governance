import { randomUUID } from 'node:crypto'
import { Inject, Injectable, type NestMiddleware } from '@nestjs/common'
import type { NextFunction, Request, Response } from 'express'
import { APP_CONFIG } from '../config/config.module.js'
import type { AppConfig } from '../config/config.schema.js'
import { resolveClientIp } from './client-ip.js'
import { requestContext } from './request-context.js'

const TRACE_HEADER = 'x-trace-id'
const TRACE_PATTERN = /^[A-Za-z0-9-]{8,64}$/

function header(req: Request, name: string): string | undefined {
  const value = req.headers[name]
  return Array.isArray(value) ? value[0] : value
}

@Injectable()
export class TraceMiddleware implements NestMiddleware {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = header(req, TRACE_HEADER)
    const traceId = incoming && TRACE_PATTERN.test(incoming) ? incoming : randomUUID()
    const ip = resolveClientIp({
      headerSecret: header(req, 'x-internal-proxy-secret'),
      headerClientIp: header(req, 'x-client-ip'),
      socketIp: req.socket.remoteAddress,
      expectedSecret: this.config.INTERNAL_PROXY_SECRET,
    })
    res.setHeader(TRACE_HEADER, traceId)
    requestContext.run({ traceId, ip, actorId: null }, next)
  }
}
