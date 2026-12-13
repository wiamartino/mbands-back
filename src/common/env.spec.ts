import { envNumber } from './env';

describe('envNumber', () => {
  const KEY = 'ENV_NUMBER_TEST';
  afterEach(() => delete process.env[KEY]);

  it('uses the fallback when unset or empty', () => {
    expect(envNumber(KEY, 7)).toBe(7);
    process.env[KEY] = ' ';
    expect(envNumber(KEY, 7)).toBe(7);
  });

  it('keeps 0 instead of replacing it with the fallback', () => {
    process.env[KEY] = '0';
    expect(envNumber(KEY, 7)).toBe(0);
  });

  it('reads other numbers', () => {
    process.env[KEY] = '25';
    expect(envNumber(KEY, 7)).toBe(25);
  });

  it('refuses a value that is not a number', () => {
    process.env[KEY] = 'ten';
    expect(() => envNumber(KEY, 7)).toThrow(
      'Environment variable ENV_NUMBER_TEST must be a number, got "ten"',
    );
  });
});
