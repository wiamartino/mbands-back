import { ValidateBy, ValidationOptions, buildMessage } from 'class-validator';

/** The date it is now somewhere on Earth: the furthest zone is UTC+14 */
export function latestTodayAnywhere(): string {
  return new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * The value (YYYY-MM-DD, or a full ISO date) must not be after today. It
 * allows today in every time zone, so a client ahead of UTC is not refused
 * its own date.
 */
export function NotFutureDate(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'notFutureDate',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' &&
          value.slice(0, 10) <= latestTodayAnywhere(),
        defaultMessage: buildMessage(
          (eachPrefix) => `${eachPrefix}$property must not be in the future`,
          validationOptions,
        ),
      },
    },
    validationOptions,
  );
}
