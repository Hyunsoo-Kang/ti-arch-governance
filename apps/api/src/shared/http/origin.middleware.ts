import { Inject, Injectable, type NestMiddleware } from '@nestjs/common'
import type { NextFunction, Request, Response } from 'express'
import { APP_CONFIG } from '../config/config.module.js'
import type { AppConfig } from '../config/config.schema.js'
import { DomainError } from '../errors/domain-error.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function isOriginAllowed(
  method: string,
  origin: string | undefined,
  allowed: readonly string[],
): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true
  if (origin === undefined) return true
  return allowed.includes(origin.toLowerCase())
}

@Injectable()
export class OriginMiddleware implements NestMiddleware {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  use(req: Request, _res: Response, next: NextFunction): void {
    if (!isOriginAllowed(req.method, req.headers.origin, this.config.ALLOWED_ORIGINS)) {
      next(new DomainError('origin-not-allowed', '허용되지 않은 Origin'))
      return
    }
    next()
  }
}
