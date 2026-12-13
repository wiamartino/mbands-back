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
} from 'class-validator';
import { MaxCurrentYear } from '../../common/validators/max-current-year.validator';

export class CreateBandDto {
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly name: string;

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
  readonly countryId: number;

  @IsBoolean()
  @IsOptional()
  readonly active?: boolean;

  @IsUrl()
  @IsOptional()
  @Length(0, 500)
  readonly website?: string;

  @IsString()
  @IsOptional()
  readonly description?: string;

  @IsUrl()
  @IsOptional()
  @Length(0, 500)
  readonly imageUrl?: string;
}
