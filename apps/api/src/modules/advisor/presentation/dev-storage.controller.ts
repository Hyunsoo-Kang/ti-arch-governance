import { Controller, Get, HttpCode, Inject, Param, Put, Query, Req, Res } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import type { Request, Response } from 'express'
import { OBJECT_STORAGE, type ObjectStorage } from '../application/ports.js'
import { ATTACHMENT_LIMITS } from '../application/attachments.service.js'
import { LocalStorage } from '../infrastructure/local-storage.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

/** 개발·E2E 전용 업로드·내려받기 경로(OBJECT_STORAGE=local일 때만, research R4) */
@ApiExcludeController()
@Controller('advisor/dev-storage')
export class DevStorageController {
  constructor(@Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage) {}

  @Put('*key')
  @HttpCode(204)
  async upload(
    @Param('key') key: string | string[],
    @Query('expires') expires: string,
    @Query('token') token: string,
    @Req() req: Request,
  ): Promise<void> {
    const local = this.local(key, expires, token)
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req as AsyncIterable<Buffer>) {
      size += chunk.length
      if (size > ATTACHMENT_LIMITS.maxBytes) throw new DomainError('validation', '파일이 너무 큽니다')
      chunks.push(chunk)
    }
    await (this.storage as LocalStorage).write(local, new Uint8Array(Buffer.concat(chunks)))
  }

  @Get('*key')
  async download(
    @Param('key') key: string | string[],
    @Query('expires') expires: string,
    @Query('token') token: string,
    @Res() res: Response,
  ): Promise<void> {
    const local = this.local(key, expires, token)
    const data = await this.storage.read(local)
    if (!data) throw new DomainError('not-found', '파일 없음')
    res.setHeader('Content-Type', 'application/octet-stream')
    res.send(Buffer.from(data))
  }

  private local(key: string | string[], expires: string, token: string): string {
    const path = Array.isArray(key) ? key.join('/') : key
    if (!(this.storage instanceof LocalStorage) || !this.storage.verify(path, Number(expires), token))
      throw new DomainError('not-found', '없는 경로')
    return path
  }
}
