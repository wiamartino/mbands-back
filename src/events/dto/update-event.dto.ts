import { IntersectionType, PartialType } from '@nestjs/swagger';
import { CreateEventDto } from './create-event.dto';
import { VersionedUpdateDto } from '../../common/dto/versioned-update.dto';

/**
 * Every field is optional, but a field that is sent must be valid: `null`
 * is refused unless the create DTO allows it (skipNullProperties: false)
 */
export class UpdateEventDto extends IntersectionType(
  PartialType(CreateEventDto, { skipNullProperties: false }),
  VersionedUpdateDto,
) {}
