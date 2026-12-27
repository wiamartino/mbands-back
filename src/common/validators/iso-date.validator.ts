import {
  isDateString,
  ValidateBy,
  ValidationOptions,
  buildMessage,
} from 'class-validator';

const FORMAT =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * A date (YYYY-MM-DD), optionally with a time and offset, that exists and
 * whose UTC year is 1-9999. @IsDateString also accepts week dates, basic
 * format and bare hours, which JavaScript or PostgreSQL cannot read.
 */
export function IsIsoDate(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isIsoDate',
      validator: {
        validate: (value: unknown) => {
          if (
            typeof value !== 'string' ||
            !FORMAT.test(value) ||
            !isDateString(value, { strict: true })
          ) {
            return false;
          }
          const year = new Date(value).getUTCFullYear();
          return year >= 1 && year <= 9999;
        },
        defaultMessage: buildMessage(
          (eachPrefix) =>
            `${eachPrefix}$property must be a valid ISO 8601 date string (YYYY-MM-DD, optionally with a time such as T20:00:00Z)`,
          validationOptions,
        ),
      },
    },
    validationOptions,
  );
}
