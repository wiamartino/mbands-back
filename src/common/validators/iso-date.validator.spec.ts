import { validateSync } from 'class-validator';
import { IsIsoDate } from './iso-date.validator';

class Dto {
  @IsIsoDate()
  date: unknown;
}

const valid = (date: unknown) =>
  validateSync(Object.assign(new Dto(), { date })).length === 0;

describe('IsIsoDate', () => {
  it.each([
    '2027-06-01',
    '2028-02-29',
    '2027-06-01T20:00Z',
    '2027-06-01T20:00:00.123Z',
    '2027-06-01T20:00:00-05:00',
    '2027-06-01T20:00:00+0500',
    '9999-12-31T23:59:59Z',
  ])('accepts %s', (date) => expect(valid(date)).toBe(true));

  it.each([
    '20270601',
    '2027-W10-1',
    '2027',
    '2027-06',
    '2027-06-01T20',
    '2027-02-30',
    '2027-06-01T25:00Z',
    '9999-12-31T23:59:59-12:00', // the year 10000 in UTC
    '',
    null,
    20270601,
  ])('refuses %p', (date) => expect(valid(date)).toBe(false));
});
