import { IntersectionType, PartialType } from '@nestjs/swagger';
import { CreateBandDto } from './create-band.dto';
import { VersionedUpdateDto } from '../../common/dto/versioned-update.dto';

export class UpdateBandDto extends IntersectionType(
  PartialType(CreateBandDto),
  VersionedUpdateDto,
) {}
