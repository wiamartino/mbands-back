import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';
import { IsStrongPassword } from '../validators/password.validator';

export class ChangePasswordDto {
  @ApiProperty({ description: 'Current password' })
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @ApiProperty({
    description:
      'New password (8+ chars, uppercase, lowercase, number, special char)',
  })
  @IsString()
  @Length(8, 255)
  @IsStrongPassword()
  newPassword: string;
}
