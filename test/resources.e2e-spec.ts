import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { DatabaseExceptionFilter } from '../src/common/filters/database-exception.filter';
import { User } from '../src/users/entities/user.entity';
import { Role } from '../src/users/entities/role.entity';

/**
 * Create, read and delete every resource through the API against a real
 * database: the unit tests mock TypeORM and missed that deleting a
 * country, member or song failed on every call.
 */
describe('Resources (e2e)', () => {
  let app: INestApplication;
  let token: string;
  const run = Date.now().toString(36);
  // Country codes are upper-case letters only; random ones avoid clashes
  // with earlier runs on the same database
  const letters = (n: number) =>
    Array.from({ length: n }, () =>
      String.fromCharCode(65 + Math.floor(Math.random() * 26)),
    ).join('');
  const password = 'Str0ng!Passw0rd';

  const api = () => request(app.getHttpServer());
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // Same setup as main.ts
    app.setGlobalPrefix('v1');
    app.useGlobalFilters(
      // Order matters: Nest checks the last one first, so database errors
      // reach DatabaseExceptionFilter before the catch-all
      new HttpExceptionFilter(),
      new DatabaseExceptionFilter(),
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    const username = `Admin_${run}`;
    await api()
      .post('/v1/auth/register')
      .send({ username, password, email: `admin_${run}@example.com` })
      .expect(201);

    // Promote to admin directly, like the user:role script does
    const dataSource = app.get(DataSource);
    const user = await dataSource.getRepository(User).findOneOrFail({
      where: { username: username.toLowerCase() },
    });
    user.roles = [
      await dataSource.getRepository(Role).findOneByOrFail({ name: 'admin' }),
    ];
    await dataSource.getRepository(User).save(user);

    // Logging in with a different case reaches the same account
    const login = await api()
      .post('/v1/auth/login')
      .send({ username: username.toUpperCase(), password })
      .expect(200);
    token = login.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates, reads and deletes each resource', async () => {
    const country = await auth(api().post('/v1/countries'))
      .send({ name: `Land ${run}`, code: letters(3), alpha2Code: letters(2) })
      .expect(201);
    const band = await auth(api().post('/v1/bands'))
      .send({
        name: `Band ${run}`,
        genre: 'Rock',
        yearFormed: 2000,
        countryId: country.body.id,
      })
      .expect(201);
    const bandId = band.body.id;

    const member = await auth(api().post('/v1/members'))
      .send({ name: 'M', instrument: 'Bass', bandId })
      .expect(201);
    const album = await auth(api().post('/v1/albums'))
      .send({ name: 'A', bandId })
      .expect(201);
    const song = await auth(api().post('/v1/songs'))
      .send({ title: 'S', bandId, albumIds: [album.body.id] })
      .expect(201);
    const event = await auth(api().post('/v1/events'))
      .send({
        title: 'E',
        description: 'd',
        date: '2030-01-01T20:00:00Z',
        bandId,
        ticketPrice: 25.5,
      })
      .expect(201);

    const read = await auth(api().get(`/v1/events/${event.body.id}`)).expect(
      200,
    );
    expect(read.body.ticketPrice).toBe(25.5);

    // The detail endpoints include the band's and country's records
    const bandDetail = await auth(api().get(`/v1/bands/${bandId}`)).expect(200);
    expect(bandDetail.body).toMatchObject({
      country: { id: country.body.id },
      members: [{ id: member.body.id }],
      albums: [{ id: album.body.id, songs: [{ id: song.body.id }] }],
      songs: [{ id: song.body.id }],
      events: [{ id: event.body.id }],
    });
    await auth(api().patch(`/v1/events/${event.body.id}`))
      .send({ countryId: country.body.id })
      .expect(200);
    const countryDetail = await auth(
      api().get(`/v1/countries/${country.body.id}`),
    ).expect(200);
    expect(countryDetail.body).toMatchObject({
      bands: [{ id: bandId }],
      events: [{ id: event.body.id, band: { id: bandId } }],
    });

    // Each resource can be deleted on its own
    for (const [path, id] of [
      ['songs', song.body.id],
      ['members', member.body.id],
      ['events', event.body.id],
      ['albums', album.body.id],
    ]) {
      await auth(api().delete(`/v1/${path}/${id}`)).expect(204);
      await auth(api().get(`/v1/${path}/${id}`)).expect(404);
      // Deleting twice is safe
      await auth(api().delete(`/v1/${path}/${id}`)).expect(204);
    }

    // A country in use can't be deleted; once its band is gone, it can
    await auth(api().delete(`/v1/countries/${country.body.id}`)).expect(409);
    await auth(api().delete(`/v1/bands/${bandId}`)).expect(204);
    await auth(api().delete(`/v1/countries/${country.body.id}`)).expect(204);
    await auth(api().get(`/v1/countries/${country.body.id}`)).expect(404);
  });

  it('deleting a band also deletes its children', async () => {
    const country = await auth(api().post('/v1/countries'))
      .send({ name: `Other ${run}`, code: letters(3), alpha2Code: letters(2) })
      .expect(201);
    const band = await auth(api().post('/v1/bands'))
      .send({
        name: `Parent ${run}`,
        genre: 'Rock',
        yearFormed: 2000,
        countryId: country.body.id,
      })
      .expect(201);
    const album = await auth(api().post('/v1/albums'))
      .send({ name: 'Child', bandId: band.body.id })
      .expect(201);

    await auth(api().delete(`/v1/bands/${band.body.id}`)).expect(204);
    await auth(api().get(`/v1/albums/${album.body.id}`)).expect(404);
  });

  it('rejects dates that do not exist', async () => {
    await auth(api().post('/v1/members'))
      .send({
        name: 'M',
        instrument: 'Bass',
        bandId: 1,
        joinDate: '2020-02-30',
      })
      .expect(400);
  });
});
