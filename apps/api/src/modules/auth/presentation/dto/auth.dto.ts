import { ApiProperty } from '@nestjs/swagger'
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator'

export class SignupRequestDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string

  @ApiProperty({ minLength: 1, maxLength: 50 })
  @IsString()
  @Length(1, 50)
  name: string

  @ApiProperty({ example: '010-1234-5678', description: '휴대폰 번호. 인증 코드를 문자로 받는다' })
  @IsString()
  @Length(9, 20)
  phone: string

  @ApiProperty({ pattern: '^[A-Z]{3}$', description: '소속 팀 코드(GET /org)' })
  @Matches(/^[A-Z]{3}$/)
  teamCode: string

  @ApiProperty({ required: false, maxLength: 50, description: '선택 항목' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  jobTitle?: string
}

export class EmailRequestDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string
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
}

export class CodeSentDto {
  @ApiProperty({ example: '010-****-5678', description: '문자를 보낸 번호(가운데 가림)' })
  sentTo: string
}
