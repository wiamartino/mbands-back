import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { UpdateBandDto } from '../bands/dto/update-band.dto';
import { CreateBandDto } from '../bands/dto/create-band.dto';
import { UpdateMemberDto } from '../members/dto/update-member.dto';
import { UpdateCountryDto } from '../countries/dto/update-country.dto';
import { CreateEventDto } from '../events/dto/create-event.dto';
import { UpdateEventDto } from '../events/dto/update-event.dto';
import { CreateMemberDto } from '../members/dto/create-member.dto';
import { CreateAlbumDto } from '../albums/dto/create-album.dto';
import { RegisterDto } from '../auth/dto/register.dto';
import { LoginDto } from '../auth/dto/login.dto';
import { UpdateAlbumDto } from '../albums/dto/update-album.dto';
import { UpdateSongDto } from '../songs/dto/update-song.dto';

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

  describe('null in updates', () => {
    it.each([
      ['UpdateBandDto', UpdateBandDto, 'name'],
      ['UpdateBandDto', UpdateBandDto, 'countryId'],
      ['UpdateBandDto', UpdateBandDto, 'active'],
      ['UpdateBandDto', UpdateBandDto, 'version'],
      ['UpdateAlbumDto', UpdateAlbumDto, 'bandId'],
      ['UpdateMemberDto', UpdateMemberDto, 'bandId'],
      ['UpdateMemberDto', UpdateMemberDto, 'name'],
      ['UpdateMemberDto', UpdateMemberDto, 'isActive'],
      ['UpdateSongDto', UpdateSongDto, 'bandId'],
      ['UpdateSongDto', UpdateSongDto, 'title'],
      ['UpdateSongDto', UpdateSongDto, 'albumIds'],
      ['UpdateEventDto', UpdateEventDto, 'bandId'],
      ['UpdateEventDto', UpdateEventDto, 'eventType'],
      ['UpdateCountryDto', UpdateCountryDto, 'name'],
      ['UpdateCountryDto', UpdateCountryDto, 'isActive'],
    ])('%s refuses null for %s', async (_name, metatype, field) => {
      await expect(validate(metatype, { [field]: null })).rejects.toThrow();
    });

    it.each([
      ['UpdateBandDto', UpdateBandDto, 'website'],
      ['UpdateMemberDto', UpdateMemberDto, 'leaveDate'],
      ['UpdateEventDto', UpdateEventDto, 'countryId'],
      ['UpdateAlbumDto', UpdateAlbumDto, 'releaseDate'],
    ])(
      '%s accepts null to clear optional %s',
      async (_name, metatype, field) => {
        const result = await validate(metatype, { [field]: null });
        expect(result[field]).toBeNull();
      },
    );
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

  describe('dates must exist', () => {
    const member = (joinDate: string) => ({
      name: 'M',
      instrument: 'Bass',
      bandId: 1,
      joinDate,
    });

    it.each(['2026-02-30', '2023-02-29', '2026-13-01'])(
      'rejects %s',
      async (date) => {
        await expect(validate(CreateMemberDto, member(date))).rejects.toThrow();
        await expect(
          validate(CreateAlbumDto, { name: 'A', bandId: 1, releaseDate: date }),
        ).rejects.toThrow();
        await expect(
          validate(CreateEventDto, {
            title: 't',
            description: 'd',
            date,
            bandId: 1,
          }),
        ).rejects.toThrow();
      },
    );

    it.each(['2024-02-29', '2026-02-28', '2026-01-01T20:00:00Z'])(
      'accepts %s',
      async (date) => {
        await expect(
          validate(CreateMemberDto, member(date)),
        ).resolves.toBeDefined();
      },
    );
  });

  it('names the allowed values for an invalid instrument', async () => {
    await expect(
      validate(CreateMemberDto, { name: 'M', instrument: 'Flute', bandId: 1 }),
    ).rejects.toMatchObject({
      response: {
        message: [
          'instrument must be one of the following values: Guitar, Bass, Drums, Keyboard, Vocals, Other',
        ],
      },
    });
  });

  describe('usernames and emails are case-insensitive', () => {
    it('lower-cases and trims them on register', async () => {
      const result = await validate(RegisterDto, {
        username: '  Alice ',
        email: 'Alice@Example.COM',
        password: 'Str0ng!Passw0rd',
      });
      expect(result.username).toBe('alice');
      expect(result.email).toBe('alice@example.com');
    });

    it('lower-cases the username on login', async () => {
      const result = await validate(LoginDto, {
        username: 'ALICE',
        password: 'Str0ng!Passw0rd',
      });
      expect(result.username).toBe('alice');
    });
  });
});
