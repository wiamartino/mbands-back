import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto';

// Mock bcrypt
jest.mock('bcrypt');
const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const refreshHash = sha256('refresh-token');

describe('AuthService', () => {
  let service: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;

  const mockUser = {
    userId: 1,
    username: 'testuser',
    email: 'test@example.com',
    password: 'hashedPassword',
    firstName: 'Test',
    lastName: 'User',
    isActive: true,
    createdAt: new Date(),
    roles: [],
    lastLoginAt: null,
    updatedAt: new Date(),
    deletedAt: null,
  };

  const mockUsersService = {
    findOne: jest.fn(),
    findByEmail: jest.fn(),
    create: jest.fn(),
    findById: jest.fn(),
    updateRefreshToken: jest.fn(),
    updateLastLogin: jest.fn(),
    updateRefreshTokenAndLastLogin: jest.fn(),
    findRoles: jest.fn(),
    endSessions: jest.fn(),
    updatePassword: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
    decode: jest.fn(),
    verify: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'JWT_SECRET') return 'jwt-secret';
      if (key === 'JWT_REFRESH_SECRET') return 'refresh-secret';
      if (key === 'JWT_ACCESS_EXPIRES_IN') return '15m';
      if (key === 'JWT_REFRESH_EXPIRES_IN') return '7d';
      return undefined;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get<UsersService>(UsersService);
    jwtService = module.get<JwtService>(JwtService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateUser', () => {
    it('should return user for valid credentials with bcrypt', async () => {
      mockUsersService.findOne.mockResolvedValue(mockUser);
      mockedBcrypt.compare.mockResolvedValue(true as never);

      const result = await service.validateUser('testuser', 'password123');

      expect(usersService.findOne).toHaveBeenCalledWith('testuser');
      expect(bcrypt.compare).toHaveBeenCalledWith(
        'password123',
        'hashedPassword',
      );
      expect(result).toEqual(mockUser);
    });

    it('should return null for non-existent user', async () => {
      mockUsersService.findOne.mockResolvedValue(null);

      const result = await service.validateUser('nonexistent', 'password123');

      expect(result).toBeNull();
    });

    it('should still run bcrypt for non-existent user (timing-safe)', async () => {
      mockUsersService.findOne.mockResolvedValue(null);
      mockedBcrypt.compare.mockResolvedValue(false as never);

      await service.validateUser('nonexistent', 'password123');

      expect(bcrypt.compare).toHaveBeenCalledTimes(1);
    });

    it('should return null for invalid password', async () => {
      mockUsersService.findOne.mockResolvedValue(mockUser);
      mockedBcrypt.compare.mockResolvedValue(false as never);

      const result = await service.validateUser('testuser', 'wrongpassword');

      expect(result).toBeNull();
    });

    it('should return null for inactive user', async () => {
      mockUsersService.findOne.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });
      mockedBcrypt.compare.mockResolvedValue(true as never);

      const result = await service.validateUser('testuser', 'password123');

      expect(result).toBeNull();
    });
  });

  describe('login', () => {
    it('should return access token and user data', async () => {
      mockJwtService.sign
        .mockReturnValueOnce('access-token')
        .mockReturnValueOnce('refresh-token');
      mockJwtService.decode.mockReturnValue({
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      mockUsersService.updateRefreshTokenAndLastLogin.mockResolvedValue(
        undefined,
      );

      const result = await service.login(mockUser);

      expect(jwtService.sign).toHaveBeenNthCalledWith(
        1,
        {
          sub: mockUser.userId,
          username: mockUser.username,
          email: mockUser.email,
          type: 'access',
        },
        expect.any(Object),
      );
      expect(jwtService.sign).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ sub: mockUser.userId, type: 'refresh' }),
        expect.any(Object),
      );
      expect(jwtService.sign).toHaveBeenCalledTimes(2);
      expect(jwtService.decode).toHaveBeenCalledWith('refresh-token');
      expect(usersService.updateRefreshTokenAndLastLogin).toHaveBeenCalledWith(
        mockUser.userId,
        refreshHash,
        expect.any(Date),
      );
      expect(result).toEqual({
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        user: {
          id: mockUser.userId.toString(),
          username: mockUser.username,
          email: mockUser.email,
          firstName: mockUser.firstName,
          lastName: mockUser.lastName,
          isActive: mockUser.isActive,
          createdAt: mockUser.createdAt,
          roles: [],
        },
      });
    });
  });

  describe('register', () => {
    const registerDto: RegisterDto = {
      username: 'newuser',
      password: 'NewSecurePass123!',
      email: 'newuser@example.com',
      firstName: 'New',
      lastName: 'User',
    };

    it('should register user successfully with the viewer role', async () => {
      const viewerRole = { id: 1, name: 'viewer' };
      mockUsersService.findRoles.mockResolvedValue([viewerRole]);
      mockUsersService.create.mockResolvedValue(mockUser);
      mockUsersService.updateRefreshTokenAndLastLogin.mockResolvedValue(
        undefined,
      );
      mockedBcrypt.hash.mockResolvedValueOnce('hashedPassword' as never);
      mockJwtService.sign
        .mockReturnValueOnce('access-token')
        .mockReturnValueOnce('refresh-token');
      mockJwtService.decode.mockReturnValue({
        exp: Math.floor(Date.now() / 1000) + 3600,
      });

      const result = await service.register(registerDto);

      expect(bcrypt.hash).toHaveBeenCalledWith(registerDto.password, 10);
      expect(usersService.create).toHaveBeenCalledWith({
        username: registerDto.username,
        password: 'hashedPassword',
        email: registerDto.email,
        firstName: registerDto.firstName,
        lastName: registerDto.lastName,
        isActive: true,
        roles: [viewerRole],
      });
      expect(mockUsersService.findRoles).toHaveBeenCalledWith(['viewer']);
      expect(usersService.updateRefreshTokenAndLastLogin).toHaveBeenCalledWith(
        mockUser.userId,
        refreshHash,
        expect.any(Date),
      );
      expect(result).toHaveProperty('access_token', 'access-token');
      expect(result).toHaveProperty('refresh_token', 'refresh-token');
      expect(result).toHaveProperty('user');
    });

    it('should throw ConflictException for existing username', async () => {
      const dbError = new Error('duplicate key value');
      (dbError as any).code = '23505';
      (dbError as any).detail = 'Key (username)=(newuser) already exists.';
      mockUsersService.create.mockRejectedValue(dbError);

      await expect(service.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw ConflictException for existing email', async () => {
      const dbError = new Error('duplicate key value');
      (dbError as any).code = '23505';
      (dbError as any).detail =
        'Key (email)=(newuser@example.com) already exists.';
      mockUsersService.create.mockRejectedValue(dbError);

      await expect(service.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('refreshTokens', () => {
    const storedUser = {
      ...mockUser,
      refreshTokenHash: refreshHash,
      refreshTokenExpiresAt: new Date(Date.now() + 60_000),
    };

    it('should accept the exact stored refresh token', async () => {
      mockJwtService.verify.mockReturnValue({ sub: 1 });
      mockUsersService.findById.mockResolvedValue(storedUser);
      mockJwtService.sign
        .mockReturnValueOnce('new-access')
        .mockReturnValueOnce('new-refresh');
      mockJwtService.decode.mockReturnValue({
        exp: Math.floor(Date.now() / 1000) + 3600,
      });

      const result = await service.refreshTokens('refresh-token');

      expect(result.access_token).toBe('new-access');
      expect(usersService.updateRefreshTokenAndLastLogin).toHaveBeenCalledWith(
        1,
        sha256('new-refresh'),
        expect.any(Date),
      );
    });

    it('should reject an access token used as a refresh token', async () => {
      mockJwtService.verify.mockReturnValue({ sub: 1, type: 'access' });
      mockUsersService.findById.mockResolvedValue(storedUser);

      await expect(service.refreshTokens('refresh-token')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(
        usersService.updateRefreshTokenAndLastLogin,
      ).not.toHaveBeenCalled();
    });

    it('should reject a different token sharing a long common prefix', async () => {
      // bcrypt would accept this (72-byte truncation); SHA-256 must not
      const prefix = 'x'.repeat(100);
      mockJwtService.verify.mockReturnValue({ sub: 1 });
      mockUsersService.findById.mockResolvedValue({
        ...storedUser,
        refreshTokenHash: sha256(prefix + 'old'),
      });

      await expect(service.refreshTokens(prefix + 'new')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('ends all sessions of the user', async () => {
      await service.logout(7);
      expect(mockUsersService.endSessions).toHaveBeenCalledWith(7);
    });
  });

  describe('getProfile', () => {
    it('returns the user with role names', async () => {
      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        roles: [{ name: 'editor' }],
      });

      const result = await service.getProfile(1);

      expect(result).toMatchObject({
        id: '1',
        username: 'testuser',
        roles: ['editor'],
      });
      expect(result).not.toHaveProperty('password');
    });

    it('rejects an unknown user', async () => {
      mockUsersService.findById.mockResolvedValue(null);
      await expect(service.getProfile(1)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('changePassword', () => {
    const dto = { currentPassword: 'Old!Pass1', newPassword: 'N3w!Pass1' };

    beforeEach(() => {
      mockUsersService.findById.mockResolvedValue(mockUser);
      mockJwtService.sign
        .mockReturnValueOnce('new-access')
        .mockReturnValueOnce('new-refresh');
      mockJwtService.decode.mockReturnValue({
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
    });

    it('stores the new hash, ends sessions and returns new tokens', async () => {
      mockedBcrypt.compare.mockResolvedValue(true as never);
      mockedBcrypt.hash.mockResolvedValue('new-hash' as never);

      const result = await service.changePassword(1, dto);

      expect(bcrypt.compare).toHaveBeenCalledWith(
        'Old!Pass1',
        'hashedPassword',
      );
      expect(mockUsersService.updatePassword).toHaveBeenCalledWith(
        1,
        'new-hash',
      );
      expect(result.access_token).toBe('new-access');
      expect(usersService.updateRefreshTokenAndLastLogin).toHaveBeenCalledWith(
        1,
        sha256('new-refresh'),
        expect.any(Date),
      );
    });

    it('rejects a wrong current password', async () => {
      mockedBcrypt.compare.mockResolvedValue(false as never);

      await expect(service.changePassword(1, dto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockUsersService.updatePassword).not.toHaveBeenCalled();
    });

    it('rejects reusing the current password', async () => {
      mockedBcrypt.compare.mockResolvedValue(true as never);

      await expect(
        service.changePassword(1, {
          currentPassword: 'Same!Pass1',
          newPassword: 'Same!Pass1',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockUsersService.updatePassword).not.toHaveBeenCalled();
    });
  });

  describe('refreshTokens for a deactivated user', () => {
    it('is rejected', async () => {
      mockJwtService.verify.mockReturnValue({ sub: 1 });
      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        isActive: false,
        refreshTokenHash: refreshHash,
      });

      await expect(service.refreshTokens('refresh-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
