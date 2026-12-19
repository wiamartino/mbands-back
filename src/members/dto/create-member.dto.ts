import {
  IsString,
  IsInt,
  IsOptional,
  IsNotEmpty,
  Length,
  IsPositive,
  IsIn,
  IsDateString,
  IsBoolean,
  Max,
} from 'class-validator';
import { Trim } from '../../common/transformers/trim';
import { INT_MAX } from '../../common/int-range';
import { NotFutureDate } from '../../common/validators/not-future-date.validator';
import { IsOptionalNotNull } from '../../common/validators/optional-not-null';

export class CreateMemberDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Length(1, 255)
  readonly name: string;

  // @IsIn, not @IsEnum: @IsEnum lists no values in its message for an array
  @IsIn(['Guitar', 'Bass', 'Drums', 'Keyboard', 'Vocals', 'Other'])
  readonly instrument: string;

  @IsInt()
  @IsPositive()
  @Max(INT_MAX)
  readonly bandId: number;

  @IsDateString({ strict: true })
  @NotFutureDate()
  @IsOptional()
  readonly joinDate?: string;

  @IsDateString({ strict: true })
  @IsOptional()
  readonly leaveDate?: string;

  @IsBoolean()
  @IsOptionalNotNull()
  readonly isActive?: boolean;

  @Trim()
  @IsString()
  @IsOptional()
  readonly biography?: string;
}
