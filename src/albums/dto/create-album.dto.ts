import {
  IsString,
  IsInt,
  IsOptional,
  IsNotEmpty,
  Length,
  IsPositive,
  IsDateString,
  IsUrl,
  Min,
} from 'class-validator';
import { Trim } from '../../common/transformers/trim';

export class CreateAlbumDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly name: string;

  @IsInt()
  @IsPositive()
  readonly bandId: number;

  @IsDateString({ strict: true })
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
  readonly totalTracks?: number;
}
