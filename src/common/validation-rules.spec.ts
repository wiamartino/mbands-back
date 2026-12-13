import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBandDto } from '../bands/dto/create-band.dto';
import { UpdateBandDto } from '../bands/dto/update-band.dto';
import { CreateAlbumDto } from '../albums/dto/create-album.dto';
import { CreateSongDto } from '../songs/dto/create-song.dto';
import { CreateMemberDto } from '../members/dto/create-member.dto';
import { CreateEventDto } from '../events/dto/create-event.dto';
import { CreateCountryDto } from '../countries/dto/create-country.dto';
import { RegisterDto } from '../auth/dto/register.dto';
import { ChangePasswordDto } from '../auth/dto/change-password.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';

async function errorsFor<T extends object>(
  cls: new () => T,
  plain: object,
): Promise<{ instance: T; fields: string[] }> {
  const instance = plainToInstance(cls, plain);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { instance, fields: errors.map((e) => e.property) };
}

describe('input validation rules', () => {
  describe('text fields are trimmed and must not be blank', () => {
    it.each([
      [
        CreateBandDto,
        { genre: 'Rock', yearFormed: 2000, countryId: 1 },
        'name',
      ],
      [CreateAlbumDto, { bandId: 1 }, 'name'],
      [CreateSongDto, { bandId: 1 }, 'title'],
      [CreateMemberDto, { instrument: 'Guitar', bandId: 1 }, 'name'],
      [
        CreateEventDto,
        { description: 'd', date: '2027-01-01', bandId: 1 },
        'title',
      ],
      [CreateCountryDto, { code: 'ABC', alpha2Code: 'AB' }, 'name'],
    ] as const)('%p rejects a blank %s', async (cls, rest, field) => {
      const { fields } = await errorsFor(cls as never, {
        ...rest,
        [field]: '   ',
      });
      expect(fields).toContain(field);
    });

    it('stores names without surrounding spaces', async () => {
      const { instance, fields } = await errorsFor(CreateBandDto, {
        name: '  Trim me ',
        genre: ' Rock ',
        yearFormed: 2000,
        countryId: 1,
        website: ' https://example.com ',
      });
      expect(fields).toEqual([]);
      expect(instance.name).toBe('Trim me');
      expect(instance.genre).toBe('Rock');
      expect(instance.website).toBe('https://example.com');
    });

    it('applies to partial updates too', async () => {
      const { fields } = await errorsFor(UpdateBandDto, { name: '  ' });
      expect(fields).toContain('name');
    });

    it('rejects a blank optional field instead of storing ""', async () => {
      const { fields } = await errorsFor(CreateAlbumDto, {
        name: 'A',
        bandId: 1,
        label: '  ',
      });
      expect(fields).toContain('label');
    });
  });

  describe('passwords are limited to what bcrypt checks (72 bytes)', () => {
    const base = { username: 'john_doe', email: 'john@example.com' };
    const strong = (length: number) => 'Aa1!' + 'x'.repeat(length - 4);

    it('accepts 72 characters', async () => {
      const { fields } = await errorsFor(RegisterDto, {
        ...base,
        password: strong(72),
      });
      expect(fields).toEqual([]);
    });

    it('rejects 73 characters on register and password change', async () => {
      expect(
        (await errorsFor(RegisterDto, { ...base, password: strong(73) }))
          .fields,
      ).toContain('password');
      expect(
        (
          await errorsFor(ChangePasswordDto, {
            currentPassword: 'old',
            newPassword: strong(73),
          })
        ).fields,
      ).toContain('newPassword');
    });

    it('counts bytes, not characters', async () => {
      // 40 characters, but "é" takes 2 bytes: 4 + 36 * 2 = 76 bytes
      const { fields } = await errorsFor(RegisterDto, {
        ...base,
        password: 'Aa1!' + 'é'.repeat(36),
      });
      expect(fields).toContain('password');
    });
  });

  describe('usernames', () => {
    const base = { email: 'john@example.com', password: 'Strong-Pass-123' };

    it.each(['john_doe', 'john.doe', 'john-doe-2', 'John_Doe'])(
      'accepts %j',
      async (username) => {
        const { fields } = await errorsFor(RegisterDto, { ...base, username });
        expect(fields).toEqual([]);
      },
    );

    it.each(['a/b', 'a b', 'a?b', '../x', 'a%2Fb', 'jöhn'])(
      'rejects %j',
      async (username) => {
        const { fields } = await errorsFor(RegisterDto, { ...base, username });
        expect(fields).toContain('username');
      },
    );
  });

  describe('pagination', () => {
    it('accepts up to 100 items per page', async () => {
      const { fields } = await errorsFor(PaginationQueryDto, { limit: '100' });
      expect(fields).toEqual([]);
    });

    it('rejects more than 100 instead of silently returning 100', async () => {
      const { fields } = await errorsFor(PaginationQueryDto, { limit: '101' });
      expect(fields).toContain('limit');
    });
  });
});
