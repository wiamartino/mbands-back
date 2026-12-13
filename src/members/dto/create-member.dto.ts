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
} from 'class-validator';
import { Trim } from '../../common/transformers/trim';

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
  readonly bandId: number;

  @IsDateString({ strict: true })
  @IsOptional()
  readonly joinDate?: string;

  @IsDateString({ strict: true })
  @IsOptional()
  readonly leaveDate?: string;

  @IsBoolean()
  @IsOptional()
  readonly isActive?: boolean;

  @Trim()
  @IsString()
  @IsOptional()
  readonly biography?: string;
}
