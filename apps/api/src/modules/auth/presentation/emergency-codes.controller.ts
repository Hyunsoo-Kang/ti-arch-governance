import { Controller, Inject, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiTags } from '@nestjs/swagger'
import { CurrentSubject, requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { IssueEmergencyCodeHandler } from '../application/issue-emergency-code.handler.js'
import { EmailRequestDto, EmergencyCodeDto } from './dto/auth.dto.js'

@ApiTags('users')
@Controller('admin/emergency-codes')
export class EmergencyCodesController {
  constructor(@Inject(IssueEmergencyCodeHandler) private readonly issue: IssueEmergencyCodeHandler) {}

  @Post()
  @ApiCreatedResponse({ type: EmergencyCodeDto, description: '발급됨. 코드는 이 응답에서만 볼 수 있다' })
  @ApiProblems(400, 401, 403, 409)
  async create(
    @CurrentSubject() subject: Subject,
    @ValidBody(EmailRequestDto) body: EmailRequestDto,
  ): Promise<EmergencyCodeDto> {
    requireAdmin(subject, 'users.manage')
    const issued = await this.issue.execute({ email: body.email, issuedBy: subject.userId })
    return { code: issued.code, expiresAt: issued.expiresAt.toISOString(), purpose: issued.purpose }
  }
}
