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
    const year = new Date().getFullYear();
    expect(await errorsFor(year)).toHaveLength(0);
    expect(await errorsFor(year + 1)).toHaveLength(1);
  });

  it('reads the year at validation time, not at startup', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z') });
    expect(await errorsFor(2027)).toHaveLength(1);

    jest.setSystemTime(new Date('2027-01-02T12:00:00Z'));
    expect(await errorsFor(2027)).toHaveLength(0);
  });
});
