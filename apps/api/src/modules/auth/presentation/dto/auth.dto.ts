import { ApiProperty } from '@nestjs/swagger'
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator'

export class EmailRequestDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string
}

export class SignupSmsCodeRequestDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string

  @ApiProperty({ example: '010-1234-5678', description: '휴대폰 번호' })
  @IsString()
  @Length(9, 20)
  phone: string
}

export class SignupCheckDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string

  @ApiProperty({ enum: ['email', 'sms'], enumName: 'CodeChannel' })
  @IsIn(['email', 'sms'])
  channel: 'email' | 'sms'

  @ApiProperty({ pattern: '^[0-9]{6}$' })
  @Matches(/^[0-9]{6}$/)
  code: string
}

export class SignupVerifyDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string

  @ApiProperty({ pattern: '^[0-9]{6}$', description: '이메일로 받은 코드' })
  @Matches(/^[0-9]{6}$/)
  emailCode: string

  @ApiProperty({ pattern: '^[0-9]{6}$', description: '문자로 받은 코드' })
  @Matches(/^[0-9]{6}$/)
  smsCode: string

  @ApiProperty({ minLength: 1, maxLength: 50 })
  @IsString()
  @Length(1, 50)
  name: string

  @ApiProperty({ pattern: '^[A-Z]{3}$', description: '소속 팀 코드(GET /org)' })
  @Matches(/^[A-Z]{3}$/)
  teamCode: string

  @ApiProperty({ required: false, maxLength: 50, description: '선택 항목' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  jobTitle?: string
}

export class VerifyRequestDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string

  @ApiProperty({ pattern: '^[0-9]{6}$' })
  @Matches(/^[0-9]{6}$/)
  code: string
}

export class CodeSentDto {
  @ApiProperty({ example: '010-****-5678', description: '코드를 보낸 곳(휴대폰은 가운데 가림)' })
  sentTo: string

  @ApiProperty({ enum: ['email', 'sms'], description: '코드를 보낸 수단' })
  channel: 'email' | 'sms'

  @ApiProperty({ description: '실제로 보내지 않고 아무 6자리나 받는 모의 발송(MVP 문자)' })
  simulated: boolean
}

export class EmergencyCodeDto {
  @ApiProperty({ pattern: '^[0-9]{6}$' }) code: string
  @ApiProperty({ format: 'date-time' }) expiresAt: string
  @ApiProperty({ enum: ['signup', 'login'], enumName: 'CodePurpose' }) purpose: 'signup' | 'login'
}
