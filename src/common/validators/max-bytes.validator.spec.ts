import { validate } from 'class-validator';
import { MaxBytes } from './max-bytes.validator';

class Sample {
  @MaxBytes(4)
  value: unknown;
}

async function isValid(value: unknown): Promise<boolean> {
  const sample = new Sample();
  sample.value = value;
  return (await validate(sample)).length === 0;
}

describe('MaxBytes', () => {
  it('accepts strings up to the limit', async () => {
    expect(await isValid('abcd')).toBe(true);
    expect(await isValid('éé')).toBe(true); // 2 x 2 bytes
  });

  it('rejects strings over the limit in UTF-8 bytes', async () => {
    expect(await isValid('abcde')).toBe(false);
    expect(await isValid('ééa')).toBe(false); // 5 bytes, 3 characters
    expect(await isValid('😀a')).toBe(false); // 4 + 1 bytes
  });

  it('rejects non-strings', async () => {
    expect(await isValid(1234)).toBe(false);
  });
});
