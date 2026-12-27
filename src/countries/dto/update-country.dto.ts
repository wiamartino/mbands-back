import { PartialType } from '@nestjs/swagger';
import { CreateCountryDto } from './create-country.dto';

/**
 * Every field is optional, but a field that is sent must be valid: `null`
 * is refused unless the create DTO allows it (skipNullProperties: false)
 */
export class UpdateCountryDto extends PartialType(CreateCountryDto, {
  skipNullProperties: false,
}) {}
