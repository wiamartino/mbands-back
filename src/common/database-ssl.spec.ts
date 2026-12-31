import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { databaseSsl } from './database-ssl';

describe('databaseSsl', () => {
  const PEM = '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----\n';
  let dir: string;
  let file: string;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'db-ssl-'));
    file = join(dir, 'cert.pem');
    writeFileSync(file, PEM);
  });
  afterAll(() => rmSync(dir, { recursive: true }));

  it('is off unless DB_SSL is true', () => {
    expect(databaseSsl({})).toBeUndefined();
    expect(
      databaseSsl({ DB_SSL: 'false', DB_SSL_CA: '/missing' }),
    ).toBeUndefined();
  });

  it('verifies the server certificate unless told not to', () => {
    expect(databaseSsl({ DB_SSL: 'true', DB_SSL_CA: '' })).toEqual({
      rejectUnauthorized: true,
    });
    expect(
      databaseSsl({ DB_SSL: 'true', DB_SSL_REJECT_UNAUTHORIZED: 'false' }),
    ).toEqual({ rejectUnauthorized: false });
  });

  it('reads files given by path', () => {
    expect(
      databaseSsl({
        DB_SSL: 'true',
        DB_SSL_CA: file,
        DB_SSL_KEY: file,
        DB_SSL_CERT: file,
      }),
    ).toEqual({ rejectUnauthorized: true, ca: PEM, key: PEM, cert: PEM });
  });

  it('accepts the PEM text itself', () => {
    expect(databaseSsl({ DB_SSL: 'true', DB_SSL_CA: PEM })?.ca).toBe(
      PEM.trim(),
    );
  });

  it('names the variable when the file is missing', () => {
    expect(() =>
      databaseSsl({ DB_SSL: 'true', DB_SSL_KEY: join(dir, 'nope.pem') }),
    ).toThrow('DB_SSL_KEY must be the path of a readable PEM file');
  });
});
