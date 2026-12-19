import { validateSync } from 'class-validator';
import { NotFutureDate } from './not-future-date.validator';

class Dto {
  @NotFutureDate()
  date: string;
}

const errors = (date: string) =>
  validateSync(Object.assign(new Dto(), { date })).length;

describe('NotFutureDate', () => {
  afterEach(() => jest.useRealTimers());

  it('accepts past dates and today', () => {
    jest.useFakeTimers({ now: new Date('2026-06-15T12:00:00Z') });
    expect(errors('1999-01-01')).toBe(0);
    expect(errors('2026-06-15')).toBe(0);
  });

  it('accepts tomorrow (UTC) while it is already that day somewhere', () => {
    jest.useFakeTimers({ now: new Date('2026-06-15T12:00:00Z') });
    expect(errors('2026-06-16')).toBe(0);
  });

  it('rejects dates after today everywhere', () => {
    jest.useFakeTimers({ now: new Date('2026-06-15T12:00:00Z') });
    expect(errors('2026-06-17')).toBe(1);
    expect(errors('2099-01-01')).toBe(1);
  });
});
