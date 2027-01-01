import { plainToInstance } from 'class-transformer';
import { DateOnly } from './date-only';

class Dto {
  @DateOnly()
  day?: unknown;
}
const day = (value: unknown) => plainToInstance(Dto, { day: value }).day;

describe('DateOnly', () => {
  it('drops the time, keeping the day as written', () => {
    expect(day('2000-01-01')).toBe('2000-01-01');
    expect(day('2000-01-01T23:30:00-05:00')).toBe('2000-01-01');
    expect(day('2000-01-01T00:30:00+09:00')).toBe('2000-01-01');
  });

  it('leaves invalid values for validation to reject', () => {
    for (const value of ['2000-02-30T10:00:00Z', '2000-01-01Tx', 5, null]) {
      expect(day(value)).toBe(value);
    }
  });
});
