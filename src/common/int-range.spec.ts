import { BadRequestException } from '@nestjs/common';
import { INT_MAX, ParseIdPipe } from './int-range';

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();
  const meta = { type: 'param' as const, data: 'id' };

  it('accepts whole numbers from 1 to INT_MAX', () => {
    expect(pipe.transform('1', meta)).toBe(1);
    expect(pipe.transform(String(INT_MAX), meta)).toBe(INT_MAX);
  });

  it.each(['0', '-1', '1.5', 'abc', '', '1e3', String(INT_MAX + 1)])(
    'rejects %p with a 400 naming the parameter',
    (value) => {
      expect(() => pipe.transform(value, meta)).toThrow(
        new BadRequestException(
          `id must be a whole number from 1 to ${INT_MAX}`,
        ),
      );
    },
  );
});
