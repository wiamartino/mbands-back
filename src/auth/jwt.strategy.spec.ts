import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { UsersService } from '../users/users.service';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let usersService: { findById: jest.Mock };

  const activeUser = (overrides: Record<string, unknown> = {}) => ({
    userId: 1,
    username: 'testuser',
    email: 'test@example.com',
    isActive: true,
    tokensValidAfter: null,
    roles: [{ name: 'editor' }],
    ...overrides,
  });

  const payload = (overrides: Record<string, unknown> = {}) => ({
    sub: 1,
    username: 'testuser',
    email: 'test@example.com',
    iat: Math.floor(Date.now() / 1000),
    type: 'access' as const,
    ...overrides,
  });

  beforeEach(async () => {
    usersService = { findById: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: UsersService, useValue: usersService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === 'JWT_SECRET' ? 'test-secret' : null,
            ),
          },
        },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  it('returns the user with role names', async () => {
    usersService.findById.mockResolvedValue(activeUser());

    const result = await strategy.validate(payload());

    expect(usersService.findById).toHaveBeenCalledWith(1);
    expect(result).toEqual({
      userId: 1,
      username: 'testuser',
      email: 'test@example.com',
      roles: ['editor'],
    });
  });

  it('rejects a refresh token used as an access token', async () => {
    usersService.findById.mockResolvedValue(activeUser());
    await expect(
      strategy.validate(payload({ type: 'refresh' })),
    ).rejects.toThrow('Invalid token type');
    expect(usersService.findById).not.toHaveBeenCalled();
  });

  it('rejects a token without a type claim', async () => {
    usersService.findById.mockResolvedValue(activeUser());
    await expect(
      strategy.validate(payload({ type: undefined })),
    ).rejects.toThrow('Invalid token type');
  });

  it('rejects an unknown user', async () => {
    usersService.findById.mockResolvedValue(null);
    await expect(strategy.validate(payload({ sub: 999 }))).rejects.toThrow(
      'User not found',
    );
  });

  it('rejects a deactivated user', async () => {
    usersService.findById.mockResolvedValue(activeUser({ isActive: false }));
    await expect(strategy.validate(payload())).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a token issued before the session cutoff', async () => {
    const cutoff = new Date();
    usersService.findById.mockResolvedValue(
      activeUser({ tokensValidAfter: cutoff }),
    );
    const issuedBefore = Math.floor(cutoff.getTime() / 1000) - 60;

    await expect(
      strategy.validate(payload({ iat: issuedBefore })),
    ).rejects.toThrow('Session has ended');
  });

  it('accepts a token issued in the same second as the cutoff', async () => {
    const cutoff = new Date();
    usersService.findById.mockResolvedValue(
      activeUser({ tokensValidAfter: cutoff }),
    );

    await expect(
      strategy.validate(payload({ iat: Math.floor(cutoff.getTime() / 1000) })),
    ).resolves.toMatchObject({ userId: 1 });
  });
});
