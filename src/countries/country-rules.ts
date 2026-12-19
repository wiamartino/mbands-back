import { BadRequestException } from '@nestjs/common';
import { Country } from './entities/country.entity';

/**
 * A deactivated country keeps its existing bands and events but takes no
 * new ones. Sending the country a record already has is allowed, so a band
 * or event in a deactivated country can still be edited.
 */
export function assertCountryAcceptsNew(
  country: Country,
  currentCountryId?: number | null,
): void {
  if (!country.isActive && country.id !== currentCountryId) {
    throw new BadRequestException(
      `Country with ID ${country.id} is deactivated and can't take new bands or events`,
    );
  }
}
