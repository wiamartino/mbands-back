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

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly title: string;

  @IsString()
  @IsNotEmpty()
  readonly description: string;

  @IsDateString({ strict: true })
  readonly date: string;

  @IsInt()
  @IsPositive()
  readonly bandId: number;

  // @IsIn, not @IsEnum: @IsEnum lists no values in its message for an array
  @IsIn(['Concert', 'Festival', 'Tour', 'Recording', 'Interview', 'Other'])
  @IsOptional()
  readonly eventType?: string;

  @IsString()
  @IsOptional()
  @Length(1, 255)
  readonly venue?: string;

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

  @IsUrl()
  @IsOptional()
  @Length(0, 500)
  readonly ticketUrl?: string;

  @IsBoolean()
  @IsOptional()
  readonly isActive?: boolean;
}
