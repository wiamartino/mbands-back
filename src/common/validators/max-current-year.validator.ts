import { ValidateBy, ValidationOptions, buildMessage } from 'class-validator';
import { latestTodayAnywhere } from './not-future-date.validator';

/**
 * Like @Max(currentYear), but reads the year at validation time. @Max(new
 * Date().getFullYear()) is evaluated once at startup, so a server running
 * across New Year would keep rejecting the new year. The current year is the
 * one in the furthest time zone, as for NotFutureDate.
 */
export function MaxCurrentYear(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'maxCurrentYear',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'number' &&
          value <= Number(latestTodayAnywhere().slice(0, 4)),
        defaultMessage: buildMessage(
          (eachPrefix) =>
            `${eachPrefix}$property must not be after the current year`,
          validationOptions,
        ),
      },
    },
    validationOptions,
  );
}
