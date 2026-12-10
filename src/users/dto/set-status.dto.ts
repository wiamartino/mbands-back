import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetStatusDto {
  @ApiProperty({
    description: 'false deactivates the account and ends its sessions',
    example: false,
  })
  @IsBoolean()
  isActive: boolean;
}
