import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, timingSafeEqual } from 'crypto';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { RegisterDto, AuthResponseDto, UserResponseDto } from './dto';

// Used to keep login timing similar whether or not the username exists
const DUMMY_PASSWORD_HASH =
  '$2b$10$Oc1fCdd/GLsZXqd5H3OPeO6IrGZJP5MIPLfu80QUDpNXEQrb2BfUS';

/**
 * Refresh tokens are JWTs longer than bcrypt's 72-byte input limit, so bcrypt
 * would only compare the (shared) header and payload prefix. A SHA-256 digest
 * covers the whole token; tokens are high-entropy so no salt/stretching needed.
 */
function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function refreshTokenMatches(token: string, storedHash: string): boolean {
  const actual = Buffer.from(hashRefreshToken(token), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async validateUser(username: string, password: string) {
    const user = await this.userService.findOne(username);

    // Always run a bcrypt comparison so response time does not reveal
    // whether the username exists. Never accept plaintext.
    const isMatch: boolean = await bcrypt.compare(
      password,
      user?.password ?? DUMMY_PASSWORD_HASH,
    );

    if (!user || !isMatch || !user.isActive) {
      return null;
    }
    return user;
  }

  async login(user: User): Promise<AuthResponseDto> {
    return this.buildAuthResponse(user);
  }

  async register(registerDto: RegisterDto): Promise<AuthResponseDto> {
    const { username, password, email, firstName, lastName } = registerDto;

    try {
      const rounds = Number(this.configService.get('BCRYPT_ROUNDS')) || 10;
      const hashedPassword = await bcrypt.hash(password, rounds);
      const newUser: Partial<User> = {
        username,
        password: hashedPassword,
        email,
        firstName: firstName || null,
        lastName: lastName || null,
        isActive: true,
      };

      const user = await this.userService.create(newUser as User);
      return this.buildAuthResponse(user);
    } catch (error: any) {
      // Handle PostgreSQL unique constraint violations (code 23505)
      if (error.code === '23505') {
        const field = error.detail?.includes('username') ? 'Username' : 'Email';
        throw new ConflictException(`${field} already exists`);
      }
      throw error;
    }
  }

  async refreshTokens(refreshToken: string): Promise<AuthResponseDto> {
    const refreshPayload = this.verifyRefreshToken(refreshToken);
    const user = await this.userService.findById(refreshPayload.sub);

    if (!user?.refreshTokenHash) {
      throw new UnauthorizedException('Refresh token is not valid');
    }

    if (!refreshTokenMatches(refreshToken, user.refreshTokenHash)) {
      throw new UnauthorizedException('Refresh token is not valid');
    }

    if (
      user.refreshTokenExpiresAt &&
      user.refreshTokenExpiresAt.getTime() < Date.now()
    ) {
      throw new UnauthorizedException('Refresh token expired');
    }

    return this.buildAuthResponse(user);
  }

  private verifyRefreshToken(token: string) {
    const refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      this.configService.get<string>('JWT_SECRET');

    try {
      return this.jwtService.verify(token, { secret: refreshSecret });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  private async buildAuthResponse(user: User): Promise<AuthResponseDto> {
    const payload = {
      sub: user.userId,
      username: user.username,
      email: user.email,
    };

    const { accessToken, refreshToken, refreshExpiresAt } =
      this.generateTokens(payload);

    const refreshTokenHash = hashRefreshToken(refreshToken);

    // Update both refresh token and last login in a single operation
    // to prevent concurrent login race conditions
    await this.userService.updateRefreshTokenAndLastLogin(
      user.userId,
      refreshTokenHash,
      refreshExpiresAt,
    );

    const userResponse: UserResponseDto = {
      id: user.userId.toString(),
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: userResponse,
    };
  }

  private generateTokens(payload: any): {
    accessToken: string;
    refreshToken: string;
    refreshExpiresAt: Date | null;
  } {
    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ||
        '15m') as any,
    });

    const refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      this.configService.get<string>('JWT_SECRET');
    const refreshExpiresIn =
      this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d';

    const refreshToken = this.jwtService.sign(payload, {
      secret: refreshSecret,
      expiresIn: refreshExpiresIn as any,
    });

    const decoded = this.jwtService.decode(refreshToken) as { exp?: number };
    const refreshExpiresAt = decoded?.exp ? new Date(decoded.exp * 1000) : null;

    return { accessToken, refreshToken, refreshExpiresAt };
  }
}
