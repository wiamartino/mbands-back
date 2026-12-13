import { IntersectionType, PartialType } from '@nestjs/swagger';
import { CreateAlbumDto } from './create-album.dto';
import { VersionedUpdateDto } from '../../common/dto/versioned-update.dto';

export class UpdateAlbumDto extends IntersectionType(
  PartialType(CreateAlbumDto),
  VersionedUpdateDto,
) {}
