import { PartialType } from '@nestjs/swagger';
import { CreateSongDto } from './create-song.dto';

/**
 * Every field is optional, but a field that is sent must be valid: `null`
 * is refused unless the create DTO allows it (skipNullProperties: false)
 */
export class UpdateSongDto extends PartialType(CreateSongDto, {
  skipNullProperties: false,
}) {}
