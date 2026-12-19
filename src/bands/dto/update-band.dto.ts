import { IntersectionType, PartialType } from '@nestjs/swagger';
import { CreateBandDto } from './create-band.dto';
import { VersionedUpdateDto } from '../../common/dto/versioned-update.dto';

/**
 * Every field is optional, but a field that is sent must be valid: `null`
 * is refused unless the create DTO allows it (skipNullProperties: false)
 */
export class UpdateBandDto extends IntersectionType(
  PartialType(CreateBandDto, { skipNullProperties: false }),
  VersionedUpdateDto,
) {}
