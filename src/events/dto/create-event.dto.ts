import {
  IsString,
  IsInt,
  IsOptional,
  IsNotEmpty,
  Length,
  IsPositive,
  IsIn,
  IsBoolean,
  IsUrl,
  IsNumber,
  Min,
  Max,
} from 'class-validator';
import { Trim } from '../../common/transformers/trim';
import { UtcIfNoOffset } from '../../common/transformers/utc-if-no-offset';
import { INT_MAX } from '../../common/int-range';
import { IsOptionalNotNull } from '../../common/validators/optional-not-null';
import { IsIsoDate } from '../../common/validators/iso-date.validator';

export class CreateEventDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly title: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  readonly description: string;

  /**
   * Date and time of the event in ISO 8601, e.g. "2027-06-01T20:00:00-03:00".
   * Without a timezone it is UTC; a date alone means midnight UTC.
   * @example "2027-06-01T20:00:00Z"
   */
  @UtcIfNoOffset()
  @IsIsoDate()
  readonly date: string;

  @IsInt()
  @IsPositive()
  @Max(INT_MAX)
  readonly bandId: number;

  // @IsIn, not @IsEnum: @IsEnum lists no values in its message for an array
  @IsIn(['Concert', 'Festival', 'Tour', 'Recording', 'Interview', 'Other'])
  @IsOptionalNotNull()
  readonly eventType?: string;

  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 255)
  readonly venue?: string;

  @Trim()
  @IsString()
  @IsOptional()
  @Length(1, 100)
  readonly city?: string;

  @IsInt()
  @IsOptional()
  @IsPositive()
  @Max(INT_MAX)
  readonly countryId?: number | null;

  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(99999999.99) // fits the numeric(10,2) column
  @IsOptional()
  readonly ticketPrice?: number;

  @Trim()
  @IsUrl()
  @IsOptional()
  @Length(0, 500)
  readonly ticketUrl?: string;

  @IsBoolean()
  @IsOptionalNotNull()
  readonly isActive?: boolean;
}
