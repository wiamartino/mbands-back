import {
  IsString,
  IsInt,
  IsOptional,
  IsNotEmpty,
  Length,
  IsPositive,
  IsIn,
  IsBoolean,
  Max,
} from 'class-validator';
import { DateOnly } from '../../common/transformers/date-only';
import { Trim } from '../../common/transformers/trim';
import { INT_MAX } from '../../common/int-range';
import { NotFutureDate } from '../../common/validators/not-future-date.validator';
import { IsOptionalNotNull } from '../../common/validators/optional-not-null';
import { IsIsoDate } from '../../common/validators/iso-date.validator';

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

  @DateOnly()
  @IsIsoDate()
  @NotFutureDate()
  @IsOptional()
  readonly joinDate?: string;

  @DateOnly()
  @IsIsoDate()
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
