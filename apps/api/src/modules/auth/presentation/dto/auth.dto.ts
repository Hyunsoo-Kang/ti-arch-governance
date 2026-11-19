import { ApiProperty } from '@nestjs/swagger'
import { IsEmail, IsIn, IsString, Length, Matches, MaxLength } from 'class-validator'
import { DIVISION_CODES, type DivisionCode } from '../../../../shared/authz/index'

export class SignupRequestDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email: string

  @ApiProperty({ minLength: 1, maxLength: 50 })
  @IsString()
  @Length(1, 50)
  name: string

  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsIn(DIVISION_CODES)
  divisionCode: DivisionCode

  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @Length(1, 100)
  department: string

  @ApiProperty({ minLength: 1, maxLength: 50 })
  @IsString()
  @Length(1, 50)
  jobTitle: string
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
