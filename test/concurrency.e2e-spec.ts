import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { AlbumsService } from '../src/albums/albums.service';
import { BandsService } from '../src/bands/bands.service';
import { CountriesService } from '../src/countries/countries.service';
import { EventsService } from '../src/events/events.service';
import { MembersService } from '../src/members/members.service';
import { SongsService } from '../src/songs/songs.service';

/**
 * Overlapping requests against a real database. The unit tests mock TypeORM,
 * so they can't tell whether the row locks work.
 *
 * Most tests hold a change open in a transaction, start the request, then
 * commit: the request must wait and see the change. No luck with timing is
 * involved, so they fail every time if a lock is missing.
 */
describe('Overlapping requests (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let countryId: number;
  let n = 0;
  const run = Date.now().toString(36);
  const unique = (label: string) => `${label} ${run} ${++n}`;
  const letters = (count: number) =>
    Array.from({ length: count }, () =>
      String.fromCharCode(65 + Math.floor(Math.random() * 26)),
    ).join('');

  const countryIds: number[] = [];
  const newCountry = async () => {
    const country = await app.get(CountriesService).create({
      name: unique('Land'),
      code: letters(3),
      alpha2Code: letters(2),
    });
    countryIds.push(country.id);
    return country.id;
  };
  const newBand = async () =>
    (
      await app.get(BandsService).create({
        name: unique('Band'),
        genre: 'Rock',
        yearFormed: 2000,
        countryId,
      })
    ).id;

  /** Runs `sql` uncommitted, starts `work`, commits, and awaits `work`. */
  async function whileChanging<T>(
    sql: string,
    params: unknown[],
    work: () => Promise<T>,
  ): Promise<PromiseSettledResult<T>> {
    const runner = db.createQueryRunner();
    await runner.connect();
    try {
      await runner.startTransaction();
      await runner.query(sql, params);
      const settled = Promise.allSettled([work()]);
      await new Promise((resolve) => setTimeout(resolve, 400));
      await runner.commitTransaction();
      return (await settled)[0];
    } finally {
      await runner.release();
    }
  }
  const rejection = (message: string) => ({
    status: 'rejected',
    reason: expect.objectContaining({
      message: expect.stringContaining(message),
    }),
  });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();
    db = app.get(DataSource);
    countryId = await newCountry();
  });

  afterAll(async () => {
    // Free the country codes, so later runs on this database can't clash
    await db.query(
      'UPDATE country SET "deletedAt" = now() WHERE id = ANY($1)',
      [countryIds],
    );
    await app.close();
  });

  it('refuses a login checked before the password changed', async () => {
    const username = `race_${run}`;
    const password = 'Str0ng!Passw0rd';
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({ username, password, email: `${username}@example.com` })
      .expect(201);
    const user = await app.get(AuthService).validateUser(username, password);
    const result = await whileChanging(
      'UPDATE "user" SET "sessionVersion" = "sessionVersion" + 1 WHERE username = $1',
      [username],
      () => app.get(AuthService).login(user!),
    );
    expect(result).toMatchObject(rejection('log in again'));
  });

  it('refuses an album for a band that is being deleted', async () => {
    const bandId = await newBand();
    const result = await whileChanging(
      'UPDATE band SET "deletedAt" = now() WHERE id = $1',
      [bandId],
      () => app.get(AlbumsService).create({ name: 'A', bandId }),
    );
    expect(result).toMatchObject(rejection('not found'));
  });

  it('refuses a band for a country that is being deactivated', async () => {
    const id = await newCountry();
    const result = await whileChanging(
      'UPDATE country SET "isActive" = false WHERE id = $1',
      [id],
      () =>
        app.get(BandsService).create({
          name: unique('Band'),
          genre: 'Rock',
          yearFormed: 2000,
          countryId: id,
        }),
    );
    expect(result).toMatchObject(rejection('deactivated'));
  });

  it('keeps the country of events added while it is deactivated', async () => {
    const bandId = await newBand();
    const id = await newCountry();
    const countries = app.get(CountriesService);
    for (let round = 0; round < 10; round++) {
      await countries.update(id, { isActive: true });
      const add = () =>
        app.get(EventsService).create({
          title: 'E',
          description: 'd',
          date: '2030-01-01T20:00:00Z',
          bandId,
          countryId: id,
        });
      const [deactivated] = await Promise.allSettled([
        countries.softRemove(id),
        add(),
        add(),
        add(),
      ]);
      expect(deactivated.status).toBe('fulfilled');
    }
    const [{ count }] = await db.query(
      'SELECT count(*)::int AS count FROM event WHERE band_id = $1 AND country_id IS NULL',
      [bandId],
    );
    expect(count).toBe(0);
  });

  it('refuses a song for an album that is moving to another band', async () => {
    const [from, to] = [await newBand(), await newBand()];
    const album = await app
      .get(AlbumsService)
      .create({ name: 'A', bandId: from });
    const result = await whileChanging(
      'UPDATE album SET band_id = $2 WHERE id = $1',
      [album.id, to],
      () =>
        app
          .get(SongsService)
          .create({ title: 'S', bandId: from, albumIds: [album.id] }),
    );
    expect(result).toMatchObject(rejection('do not belong'));
  });

  it('refuses moving an album while a song is being added to it', async () => {
    const [from, to] = [await newBand(), await newBand()];
    const album = await app
      .get(AlbumsService)
      .create({ name: 'A', bandId: from });
    const results = await Promise.allSettled([
      app
        .get(SongsService)
        .create({ title: 'S', bandId: from, albumIds: [album.id] }),
      app.get(AlbumsService).update(album.id, { bandId: to }),
    ]);
    // Whichever comes second must fail
    expect(results.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
  });

  it("does not undo another request's change to a song's albums", async () => {
    const bandId = await newBand();
    const albums = app.get(AlbumsService);
    const songs = app.get(SongsService);
    const first = await albums.create({ name: 'A', bandId });
    const second = await albums.create({ name: 'B', bandId });
    const song = await songs.create({
      title: 'S',
      bandId,
      albumIds: [first.id],
    });
    const result = await whileChanging(
      `WITH locked AS (UPDATE song SET lyrics = 'new' WHERE id = $1)
       UPDATE song_albums SET album_id = $2 WHERE song_id = $1`,
      [song.id, second.id],
      () => songs.update(song.id, { title: 'T' }),
    );
    expect(result.status).toBe('fulfilled');
    const after = await songs.findOne(song.id);
    expect(after).toMatchObject({ title: 'T', lyrics: 'new' });
    expect(after.albums.map((album) => album.id)).toEqual([second.id]);
  });

  it('checks member dates against the latest values', async () => {
    const members = app.get(MembersService);
    const member = await members.create({
      name: 'M',
      instrument: 'Bass',
      bandId: await newBand(),
      joinDate: '2000-01-01',
      leaveDate: '2010-01-01',
    });
    const result = await whileChanging(
      `UPDATE member SET "leaveDate" = '2001-01-01' WHERE id = $1`,
      [member.id],
      () => members.update(member.id, { joinDate: '2009-01-01' }),
    );
    expect(result).toMatchObject(rejection('leaveDate must not be before'));
  });
});
