import {
  IsString,
  IsInt,
  IsBoolean,
  IsOptional,
  IsNotEmpty,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Trim } from '../../common/transformers/trim';
import { IsOptionalNotNull } from '../../common/validators/optional-not-null';

export class CreateCountryDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  readonly name: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/, {
    message: 'Code must be a 3-letter uppercase ISO 3166-1 alpha-3 code',
  })
  readonly code: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(2, 2)
  @Matches(/^[A-Z]{2}$/, {
    message: 'Alpha2Code must be a 2-letter uppercase ISO 3166-1 alpha-2 code',
  })
  readonly alpha2Code: string;

  @IsInt()
  @IsOptional()
  @Min(0)
  @Max(999)
  readonly numericCode?: number;

  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 100)
  readonly region?: string;

  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 100)
  readonly subregion?: string;

  @IsBoolean()
  @IsOptionalNotNull()
  readonly isActive?: boolean;
}
