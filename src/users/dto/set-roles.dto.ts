import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, ArrayUnique, IsArray, IsEnum } from 'class-validator';
import { RoleName } from '../../auth/roles/role-name.enum';

export class SetRolesDto {
  @ApiProperty({
    description: 'Roles to assign; replaces the current ones',
    enum: RoleName,
    isArray: true,
    example: [RoleName.Editor],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsEnum(RoleName, { each: true })
  roles: RoleName[];
}
