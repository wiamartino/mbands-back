import {
  IsString,
  IsEmail,
  IsNotEmpty,
  Length,
  Matches,
  IsOptional,
  MinLength,
} from 'class-validator';
import { Trim } from '../../common/transformers/trim';
import {
  BCRYPT_MAX_BYTES,
  MaxBytes,
} from '../../common/validators/max-bytes.validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsStrongPassword } from '../validators/password.validator';
import { NormalizeIdentifier } from '../../common/transformers/normalize-identifier';

export class RegisterDto {
  @ApiProperty({
    description: 'Username for registration',
    example: 'john_doe',
    pattern: '^[a-z0-9._-]+$',
    minLength: 3,
    maxLength: 50,
  })
  @NormalizeIdentifier()
  @IsString()
  @IsNotEmpty()
  @Length(3, 50)
  @Matches(/^[a-z0-9._-]+$/, {
    message:
      'username may only contain letters, digits, dots, underscores and hyphens',
  })
  username: string;

  @ApiProperty({
    description:
      'Password for registration (must be strong: 8-72 chars, uppercase, lowercase, number, special char)',
    example: 'MySecurePass123!',
    minLength: 8,
    maxLength: 72,
  })
  @IsString()
  @MinLength(8)
  @MaxBytes(BCRYPT_MAX_BYTES)
  @IsStrongPassword()
  password: string;

  @ApiProperty({
    description: 'Email address',
    example: 'john.doe@example.com',
    maxLength: 255,
  })
  @NormalizeIdentifier()
  @IsEmail()
  @IsNotEmpty()
  @Length(5, 255)
  email: string;

  @ApiPropertyOptional({
    description: 'First name',
    example: 'John',
    maxLength: 100,
  })
  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 100)
  firstName?: string;

  @ApiPropertyOptional({
    description: 'Last name',
    example: 'Doe',
    maxLength: 100,
  })
  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 100)
  lastName?: string;
}
