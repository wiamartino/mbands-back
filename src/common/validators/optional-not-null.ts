import { ValidateIf, ValidationOptions } from 'class-validator';

/**
 * Like @IsOptional(), but only for a missing field: `null` is validated,
 * so it fails the field's other checks (e.g. @IsBoolean) with a 400. For
 * optional fields whose column cannot hold null.
 */
export function IsOptionalNotNull(validationOptions?: ValidationOptions) {
  return ValidateIf((_object, value) => value !== undefined, validationOptions);
}
