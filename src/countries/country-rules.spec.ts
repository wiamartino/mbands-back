import { BadRequestException } from '@nestjs/common';
import { assertCountryAcceptsNew } from './country-rules';
import { Country } from './entities/country.entity';

const country = (isActive: boolean) => ({ id: 7, isActive }) as Country;

describe('assertCountryAcceptsNew', () => {
  it('accepts an active country', () => {
    expect(() => assertCountryAcceptsNew(country(true))).not.toThrow();
  });

  it('refuses an inactive country for a new record', () => {
    expect(() => assertCountryAcceptsNew(country(false))).toThrow(
      BadRequestException,
    );
  });

  it('refuses moving a record to an inactive country', () => {
    expect(() => assertCountryAcceptsNew(country(false), 3)).toThrow(
      BadRequestException,
    );
  });

  it('allows a record to keep the inactive country it already has', () => {
    expect(() => assertCountryAcceptsNew(country(false), 7)).not.toThrow();
  });
});
