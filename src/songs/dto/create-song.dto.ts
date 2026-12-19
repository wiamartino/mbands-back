import {
  IsString,
  IsInt,
  IsOptional,
  IsNotEmpty,
  Length,
  IsPositive,
  IsArray,
  IsUrl,
  Min,
  Max,
} from 'class-validator';
import { Trim } from '../../common/transformers/trim';
import { INT_MAX } from '../../common/int-range';
import { IsOptionalNotNull } from '../../common/validators/optional-not-null';

export class CreateSongDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly title: string;

  @IsInt()
  @IsPositive()
  @Max(INT_MAX)
  readonly bandId: number;

  @IsInt()
  @IsOptional()
  @IsPositive()
  @Max(INT_MAX)
  readonly duration?: number;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(INT_MAX)
  readonly trackNumber?: number;

  @Trim()
  @IsString()
  @IsOptional()
  readonly lyrics?: string;

  @Trim()
  @IsUrl()
  @IsOptional()
  @Length(0, 500)
  readonly videoUrl?: string;

  @IsArray()
  @IsInt({ each: true })
  @IsPositive({ each: true })
  @IsOptionalNotNull()
  @Max(INT_MAX, { each: true })
  readonly albumIds?: number[];
}
