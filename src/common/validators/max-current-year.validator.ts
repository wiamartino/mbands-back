import { ValidateBy, ValidationOptions, buildMessage } from 'class-validator';

/**
 * Like @Max(currentYear), but reads the year at validation time. @Max(new
 * Date().getFullYear()) is evaluated once at startup, so a server running
 * across New Year would keep rejecting the new year.
 */
export function MaxCurrentYear(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'maxCurrentYear',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'number' && value <= new Date().getFullYear(),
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
