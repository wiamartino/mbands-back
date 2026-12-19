import { Transform } from 'class-transformer';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_NO_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

/**
 * Makes a date or date-time string without a timezone mean UTC:
 * "2027-06-01" becomes "2027-06-01T00:00:00Z" and "2027-06-01T20:00"
 * becomes "2027-06-01T20:00Z". Values with "Z" or an offset are unchanged.
 * Otherwise the database would read them in its own session timezone.
 */
export function UtcIfNoOffset(): PropertyDecorator {
  return Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    if (DATE_ONLY.test(value)) return `${value}T00:00:00Z`;
    if (DATE_TIME_NO_OFFSET.test(value)) return `${value}Z`;
    return value;
  });
}
