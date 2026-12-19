import { plainToInstance } from 'class-transformer';
import { UtcIfNoOffset } from './utc-if-no-offset';

class Dto {
  @UtcIfNoOffset()
  date: unknown;
}

const convert = (date: unknown) => plainToInstance(Dto, { date }).date;

describe('UtcIfNoOffset', () => {
  it('reads a date alone as midnight UTC', () => {
    expect(convert('2027-06-01')).toBe('2027-06-01T00:00:00Z');
  });

  it('reads a time without an offset as UTC', () => {
    expect(convert('2027-06-01T20:00')).toBe('2027-06-01T20:00Z');
    expect(convert('2027-06-01T20:00:15.250')).toBe('2027-06-01T20:00:15.250Z');
  });

  it('leaves times with an offset or Z unchanged', () => {
    expect(convert('2027-06-01T20:00:00Z')).toBe('2027-06-01T20:00:00Z');
    expect(convert('2027-06-01T20:00:00-05:00')).toBe(
      '2027-06-01T20:00:00-05:00',
    );
  });

  it('leaves other values for the validator to reject', () => {
    expect(convert('not a date')).toBe('not a date');
    expect(convert(42)).toBe(42);
  });
});
