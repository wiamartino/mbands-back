import { validate } from 'class-validator';
import { MaxCurrentYear } from './max-current-year.validator';

class Dto {
  @MaxCurrentYear()
  year: number;
}

const errorsFor = (year: number) =>
  validate(Object.assign(new Dto(), { year }));

describe('MaxCurrentYear', () => {
  afterEach(() => jest.useRealTimers());

  it('accepts the current year and rejects the next', async () => {
    jest.useFakeTimers({ now: new Date('2026-06-15T12:00:00Z') });
    expect(await errorsFor(2026)).toHaveLength(0);
    expect(await errorsFor(2027)).toHaveLength(1);
  });

  it('accepts the new year once it has begun anywhere, read at validation time', async () => {
    // Midnight in the furthest time zone (UTC+14) is 10:00 UTC
    jest.useFakeTimers({ now: new Date('2026-12-31T09:59:59Z') });
    expect(await errorsFor(2027)).toHaveLength(1);

    jest.setSystemTime(new Date('2026-12-31T10:00:00Z'));
    expect(await errorsFor(2027)).toHaveLength(0);
  });
});
