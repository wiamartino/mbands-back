import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import {
  BCRYPT_MAX_BYTES,
  MaxBytes,
} from '../../common/validators/max-bytes.validator';
import { IsStrongPassword } from '../validators/password.validator';

export class ChangePasswordDto {
  @ApiProperty({ description: 'Current password' })
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @ApiProperty({
    description:
      'New password (8-72 chars, uppercase, lowercase, number, special char)',
  })
  @IsString()
  @MinLength(8)
  @MaxBytes(BCRYPT_MAX_BYTES)
  @IsStrongPassword()
  newPassword: string;
}
