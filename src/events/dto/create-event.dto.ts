import {
  IsString,
  IsDateString,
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
  @IsDateString({ strict: true })
  readonly date: string;

  @IsInt()
  @IsPositive()
  readonly bandId: number;

  // @IsIn, not @IsEnum: @IsEnum lists no values in its message for an array
  @IsIn(['Concert', 'Festival', 'Tour', 'Recording', 'Interview', 'Other'])
  @IsOptional()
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
  readonly countryId?: number;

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
  @IsOptional()
  readonly isActive?: boolean;
}
