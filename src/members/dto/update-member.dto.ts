import { PartialType } from '@nestjs/swagger';
import { CreateMemberDto } from './create-member.dto';

/**
 * Every field is optional, but a field that is sent must be valid: `null`
 * is refused unless the create DTO allows it (skipNullProperties: false)
 */
export class UpdateMemberDto extends PartialType(CreateMemberDto, {
  skipNullProperties: false,
}) {}
