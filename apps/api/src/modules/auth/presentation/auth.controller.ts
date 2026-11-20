import { Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common'
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger'
import type { Request, Response } from 'express'
import { CurrentSubject, Public, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { requestContext } from '../../../shared/request-context/request-context.js'
import { GetMeQuery, MeDto } from '../../users/index.js'
import type { AuthRequestMeta } from '../application/auth-context.js'
import { LogoutHandler, RequestLoginCodeHandler, VerifyLoginHandler } from '../application/login.handlers.js'
import {
  type AuthenticatedResult,
  CheckSignupCodeHandler,
  RequestSignupEmailCodeHandler,
  RequestSignupSmsCodeHandler,
  VerifySignupHandler,
} from '../application/signup.handlers.js'
import { clearChallengeCookie, readChallenge, setChallengeCookie } from './challenge-cookie.js'
import {
  CodeSentDto,
  EmailRequestDto,
  SignupCheckDto,
  SignupSmsCodeRequestDto,
  SignupVerifyDto,
  VerifyRequestDto,
} from './dto/auth.dto.js'
import { clearSessionCookie, setSessionCookie } from './session-cookie.js'

function meta(req: Request): AuthRequestMeta {
  return {
    ip: requestContext.get()?.ip ?? null,
    userAgent: req.headers['user-agent']?.slice(0, 300) ?? null,
    challenge: readChallenge(req),
  }
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    @Inject(RequestSignupEmailCodeHandler) private readonly requestSignupEmail: RequestSignupEmailCodeHandler,
    @Inject(RequestSignupSmsCodeHandler) private readonly requestSignupSms: RequestSignupSmsCodeHandler,
    @Inject(CheckSignupCodeHandler) private readonly checkSignup: CheckSignupCodeHandler,
    @Inject(VerifySignupHandler) private readonly verifySignup: VerifySignupHandler,
    @Inject(RequestLoginCodeHandler) private readonly requestLogin: RequestLoginCodeHandler,
    @Inject(VerifyLoginHandler) private readonly verifyLogin: VerifyLoginHandler,
    @Inject(LogoutHandler) private readonly logoutHandler: LogoutHandler,
    @Inject(GetMeQuery) private readonly getMe: GetMeQuery,
  ) {}

  @Post('signup/email-code')
  @Public()
  @HttpCode(202)
  @ApiResponse({ status: 202, type: CodeSentDto, description: '이메일 코드 발송됨. tig_challenge 쿠키 발급' })
  @ApiProblems(400, 403, 409, 429)
  async signupEmailCode(
    @ValidBody(EmailRequestDto) body: EmailRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CodeSentDto> {
    const { challenge, sentTo } = await this.requestSignupEmail.execute(body, meta(req))
    setChallengeCookie(res, challenge)
    return { sentTo }
  }

  @Post('signup/sms-code')
  @Public()
  @HttpCode(202)
  @ApiResponse({ status: 202, type: CodeSentDto, description: '문자 코드 발송됨. tig_challenge 쿠키 발급' })
  @ApiProblems(400, 403, 409, 429)
  async signupSmsCode(
    @ValidBody(SignupSmsCodeRequestDto) body: SignupSmsCodeRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CodeSentDto> {
    const { challenge, sentTo } = await this.requestSignupSms.execute(body, meta(req))
    setChallengeCookie(res, challenge)
    return { sentTo }
  }

  @Post('signup/check')
  @Public()
  @HttpCode(204)
  @ApiNoContentResponse({ description: '코드가 맞음. 사용 처리는 가입 완료 때 한다' })
  @ApiProblems(400, 403)
  async signupCheck(@ValidBody(SignupCheckDto) body: SignupCheckDto, @Req() req: Request): Promise<void> {
    await this.checkSignup.execute(body, meta(req))
  }

  @Post('signup/verify')
  @Public()
  @HttpCode(201)
  @ApiCreatedResponse({ type: MeDto, description: '가입 완료. 세션 쿠키 발급' })
  @ApiProblems(400, 403, 409)
  async signupVerify(
    @ValidBody(SignupVerifyDto) body: SignupVerifyDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDto> {
    return this.completeLogin(await this.verifySignup.execute(body, meta(req)), res)
  }

  @Post('login/code')
  @Public()
  @HttpCode(202)
  @ApiResponse({ status: 202, type: CodeSentDto, description: '코드 발송됨. tig_challenge 쿠키 발급' })
  @ApiProblems(400, 403, 404, 429)
  async loginCode(
    @ValidBody(EmailRequestDto) body: EmailRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CodeSentDto> {
    const { challenge, sentTo } = await this.requestLogin.execute(body, meta(req))
    setChallengeCookie(res, challenge)
    return { sentTo }
  }

  @Post('login/verify')
  @Public()
  @HttpCode(200)
  @ApiOkResponse({ type: MeDto, description: '로그인 성공. 세션 쿠키 발급' })
  @ApiProblems(400, 403)
  async loginVerify(
    @ValidBody(VerifyRequestDto) body: VerifyRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDto> {
    return this.completeLogin(await this.verifyLogin.execute(body, meta(req)), res)
  }

  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '로그아웃됨' })
  @ApiProblems(401)
  async logout(
    @CurrentSubject() subject: Subject,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    if (req.sessionId) await this.logoutHandler.execute({ sessionId: req.sessionId, userId: subject.userId })
    clearSessionCookie(res)
  }

  private async completeLogin(result: AuthenticatedResult, res: Response): Promise<MeDto> {
    setSessionCookie(res, result.session.token, result.session.expiresAt)
    clearChallengeCookie(res)
    requestContext.setActor(result.userId)
    return this.getMe.execute(result.userId)
  }
}
