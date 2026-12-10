import { UserRole } from '@prisma/client'
import { IsEmail, IsEnum, IsString, MaxLength, MinLength } from 'class-validator'

export class CreateUserDto {
  @IsEmail()
  @MaxLength(254)
  email!: string

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName!: string

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string

  @IsEnum(UserRole)
  role!: UserRole
}
