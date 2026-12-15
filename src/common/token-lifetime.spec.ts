import { TOKEN_LIFETIME } from './token-lifetime';

describe('TOKEN_LIFETIME (JWT_*_EXPIRES_IN)', () => {
  it.each(['15m', '7d', '1h', '90s', '2 days', '1.5h', '1 week', '30 MINUTES'])(
    'accepts %j',
    (value) => {
      expect(TOKEN_LIFETIME.validate(value).error).toBeUndefined();
    },
  );

  it.each([
    '15 minutes please',
    '3600', // would be milliseconds
    '500ms',
    '-5m',
    '0x10m',
    'abc',
    '',
  ])('rejects %j', (value) => {
    expect(TOKEN_LIFETIME.validate(value).error).toBeDefined();
  });
});
