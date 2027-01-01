import {
  IsString,
  IsInt,
  IsOptional,
  IsNotEmpty,
  Length,
  IsPositive,
  IsUrl,
  Min,
  Max,
} from 'class-validator';
import { DateOnly } from '../../common/transformers/date-only';
import { Trim } from '../../common/transformers/trim';
import { INT_MAX } from '../../common/int-range';
import { IsIsoDate } from '../../common/validators/iso-date.validator';

export class CreateAlbumDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly name: string;

  @IsInt()
  @IsPositive()
  @Max(INT_MAX)
  readonly bandId: number;

  @DateOnly()
  @IsIsoDate()
  @IsOptional()
  readonly releaseDate?: string;

  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 100)
  readonly genre?: string;

  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 255)
  readonly label?: string;

  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 255)
  readonly producer?: string;

  @Trim()
  @IsUrl()
  @IsOptional()
  @Length(0, 500)
  readonly website?: string;

  @Trim()
  @IsString()
  @IsOptional()
  readonly description?: string;

  @Trim()
  @IsUrl()
  @IsOptional()
  @Length(0, 500)
  readonly coverImageUrl?: string;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(INT_MAX)
  readonly totalTracks?: number;
}
