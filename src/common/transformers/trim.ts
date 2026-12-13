import { Transform } from 'class-transformer';

/**
 * Trims surrounding whitespace from a string field before validation, so
 * "  " fails @IsNotEmpty / @Length(1, …) and "Name " is stored as "Name".
 * Non-string values pass through for the validators to reject.
 */
export function Trim(): PropertyDecorator {
  return Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}
