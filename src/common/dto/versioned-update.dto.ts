import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, Min, Max } from 'class-validator';
import { INT_MAX } from '../int-range';
import { IsOptionalNotNull } from '../validators/optional-not-null';

/**
 * Optional optimistic-locking field for update requests. Send the `version`
 * from the record you read; if someone changed it since, the update fails
 * with 409 instead of silently overwriting their change.
 */
export class VersionedUpdateDto {
  @ApiPropertyOptional({
    description:
      'Version of the record you last read. If it has changed since, the update is rejected with 409.',
    example: 3,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @IsOptionalNotNull()
  @Max(INT_MAX)
  readonly version?: number;
}
