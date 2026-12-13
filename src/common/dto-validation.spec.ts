import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { UpdateBandDto } from '../bands/dto/update-band.dto';
import { CreateBandDto } from '../bands/dto/create-band.dto';
import { UpdateMemberDto } from '../members/dto/update-member.dto';
import { UpdateCountryDto } from '../countries/dto/update-country.dto';
import { CreateEventDto } from '../events/dto/create-event.dto';
import { UpdateEventDto } from '../events/dto/update-event.dto';

// Same options as the global pipe in main.ts
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const validate = (metatype: ArgumentMetadata['metatype'], body: object) =>
  pipe.transform(body, { type: 'body', metatype });

describe('DTO validation', () => {
  describe('partial updates keep only the fields sent', () => {
    it.each([
      ['UpdateBandDto', UpdateBandDto, { name: 'x' }],
      ['UpdateMemberDto', UpdateMemberDto, { name: 'x' }],
      ['UpdateCountryDto', UpdateCountryDto, { name: 'x' }],
      ['UpdateEventDto', UpdateEventDto, { title: 'x' }],
    ])('%s adds no default values', async (_name, metatype, body) => {
      const result = await validate(metatype, body);
      expect({ ...result }).toEqual(body);
    });
  });

  it('CreateBandDto leaves active unset so the column default applies', async () => {
    const result = await validate(CreateBandDto, {
      name: 'b',
      genre: 'Rock',
      yearFormed: 2000,
      countryId: 1,
    });
    expect(result.active).toBeUndefined();
  });

  describe('event ticketPrice', () => {
    const event = (ticketPrice: unknown) => ({
      title: 't',
      description: 'd',
      date: '2026-01-01T20:00:00Z',
      bandId: 1,
      ticketPrice,
    });

    it.each([0, 25, 25.5, 25.99])('accepts the number %p', async (price) => {
      const result = await validate(CreateEventDto, event(price));
      expect(result.ticketPrice).toBe(price);
    });

    it.each([
      ['more than 2 decimals', 25.999],
      ['a negative price', -1],
      ['a price too large for numeric(10,2)', 100_000_000],
      ['a string', '25.50'],
    ])('rejects %s', async (_label, price) => {
      await expect(validate(CreateEventDto, event(price))).rejects.toThrow();
    });
  });
});
