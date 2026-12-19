import {
  IsString,
  IsInt,
  IsBoolean,
  IsOptional,
  IsUrl,
  IsNotEmpty,
  Length,
  Min,
  IsPositive,
  Max,
} from 'class-validator';
import { MaxCurrentYear } from '../../common/validators/max-current-year.validator';
import { Trim } from '../../common/transformers/trim';
import { INT_MAX } from '../../common/int-range';
import { IsOptionalNotNull } from '../../common/validators/optional-not-null';

export class CreateBandDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly name: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  readonly genre: string;

  @IsInt()
  @Min(1900)
  @MaxCurrentYear()
  readonly yearFormed: number;

  @IsInt()
  @IsPositive()
  @Max(INT_MAX)
  readonly countryId: number;

  @IsBoolean()
  @IsOptionalNotNull()
  readonly active?: boolean;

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
  readonly imageUrl?: string;
}
