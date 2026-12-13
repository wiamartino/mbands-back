import { IntersectionType, PartialType } from '@nestjs/swagger';
import { CreateEventDto } from './create-event.dto';
import { VersionedUpdateDto } from '../../common/dto/versioned-update.dto';

export class UpdateEventDto extends IntersectionType(
  PartialType(CreateEventDto),
  VersionedUpdateDto,
) {}
