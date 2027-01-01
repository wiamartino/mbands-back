import { Transform } from 'class-transformer';
import { isIsoDate } from '../validators/iso-date.validator';

/**
 * For fields stored as a calendar day: drops the time from a valid date, so
 * the response to a create shows what is stored. Anything else passes
 * through for @IsIsoDate() to reject.
 */
export function DateOnly(): PropertyDecorator {
  return Transform(({ value }) =>
    isIsoDate(value) ? value.slice(0, 10) : value,
  );
}
