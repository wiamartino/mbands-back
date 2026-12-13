import { parseTrustProxy } from './trust-proxy';

describe('parseTrustProxy', () => {
  it.each([undefined, '', '  ', 'false'])('%p means no proxy', (raw) => {
    expect(parseTrustProxy(raw)).toBeUndefined();
  });

  it('reads a hop count', () => {
    expect(parseTrustProxy('1')).toBe(1);
    expect(parseTrustProxy(' 2 ')).toBe(2);
  });

  it('reads "true"', () => {
    expect(parseTrustProxy('true')).toBe(true);
  });

  it('passes addresses and subnets through', () => {
    expect(parseTrustProxy('loopback, 10.0.0.0/8')).toBe(
      'loopback, 10.0.0.0/8',
    );
  });
});
