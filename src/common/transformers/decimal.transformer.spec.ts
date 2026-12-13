import { decimalTransformer } from './decimal.transformer';

describe('decimalTransformer', () => {
  it('reads numeric strings from the database as numbers', () => {
    expect(decimalTransformer.from('25.50')).toBe(25.5);
    expect(decimalTransformer.from('0.00')).toBe(0);
  });

  it('keeps null', () => {
    expect(decimalTransformer.from(null)).toBeNull();
  });

  it('writes numbers unchanged', () => {
    expect(decimalTransformer.to(25.5)).toBe(25.5);
  });
});
