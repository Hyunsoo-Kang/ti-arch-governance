import { Global, Module } from '@nestjs/common'
import { ScopeResolver } from './scope-resolver.js'

/** 범위 해석(053 고객사 범위)을 원칙·기준선·ADR 모듈이 함께 쓴다 */
@Global()
@Module({ providers: [ScopeResolver], exports: [ScopeResolver] })
export class ScopeModule {}
