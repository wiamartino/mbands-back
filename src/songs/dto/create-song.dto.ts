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
} from 'class-validator';
import { Trim } from '../../common/transformers/trim';

export class CreateSongDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly title: string;

  @IsInt()
  @IsPositive()
  readonly bandId: number;

  @IsInt()
  @IsOptional()
  @IsPositive()
  readonly duration?: number;

  @IsInt()
  @IsOptional()
  @Min(1)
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
  @IsOptional()
  readonly albumIds?: number[];
}
