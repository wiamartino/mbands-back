import { ValidateBy, ValidationOptions, buildMessage } from 'class-validator';

/**
 * bcrypt uses only the first 72 bytes of a password and ignores the rest,
 * so a longer password would be weaker than it looks.
 */
export const BCRYPT_MAX_BYTES = 72;

/** Rejects strings longer than `max` bytes in UTF-8. */
export function MaxBytes(
  max: number,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'maxBytes',
      constraints: [max],
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= max,
        defaultMessage: buildMessage(
          (each) =>
            `${each}$property must be at most $constraint1 bytes (characters outside basic Latin count as 2-4)`,
          validationOptions,
        ),
      },
    },
    validationOptions,
  );
}
