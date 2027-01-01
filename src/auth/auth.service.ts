import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'crypto';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import {
  RegisterDto,
  AuthResponseDto,
  UserResponseDto,
  ChangePasswordDto,
} from './dto';
import { DEFAULT_ROLE } from './roles/role-name.enum';
import { normalizeIdentifier } from '../common/transformers/normalize-identifier';

/**
 * Refresh tokens are JWTs longer than bcrypt's 72-byte input limit, so bcrypt
 * would only compare the (shared) header and payload prefix. A SHA-256 digest
 * covers the whole token; tokens are high-entropy so no salt/stretching needed.
 * The digest is also how a refresh token finds its session row.
 */
function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Marks what a token is for. Access and refresh tokens may share a secret,
 * so without this a refresh token would also pass as an access token.
 */
export type TokenType = 'access' | 'refresh';

@Injectable()
export class AuthService {
  /** Compared against when the username does not exist (see validateUser) */
  private readonly dummyPasswordHash: Promise<string>;

  constructor(
    private readonly userService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    // Hashed with the configured cost, or unknown users would answer faster
    this.dummyPasswordHash = this.hashPassword(randomUUID());
  }

  async validateUser(username: string, password: string) {
    const user = await this.userService.findOne(username);

    // Always run a bcrypt comparison so response time does not reveal
    // whether the username exists. Never accept plaintext.
    const isMatch: boolean = await bcrypt.compare(
      password,
      user?.password ?? (await this.dummyPasswordHash),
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
      const hashedPassword = await this.hashPassword(password);
      const roles = await this.userService.findRoles([DEFAULT_ROLE]);
      const newUser: Partial<User> = {
        username: normalizeIdentifier(username),
        password: hashedPassword,
        email: normalizeIdentifier(email),
        firstName: firstName || null,
        lastName: lastName || null,
        isActive: true,
        roles,
      };

      const user = await this.userService.create(newUser as User);
      return this.buildAuthResponse(user);
    } catch (error: any) {
      // Handle PostgreSQL unique constraint violations (code 23505)
      if (error.code === '23505') {
        const field = error.detail?.startsWith('Key (username)')
          ? 'Username'
          : 'Email';
        throw new ConflictException(`${field} already exists`);
      }
      throw error;
    }
  }

  /**
   * Exchanges a refresh token for a new pair. Only the session (device) the
   * token belongs to is rotated; the user's other devices are unaffected.
   * Each refresh token works once.
   */
  async refreshTokens(refreshToken: string): Promise<AuthResponseDto> {
    const refreshPayload = this.verifyRefreshToken(refreshToken);
    // Tokens issued before the type claim have none; those are still
    // accepted here because the stored-hash lookup below binds them anyway
    if (refreshPayload.type === 'access') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const oldHash = hashRefreshToken(refreshToken);
    const session = await this.userService.findSessionByTokenHash(oldHash);
    const user = session?.user;
    if (!session || !user || user.userId !== refreshPayload.sub) {
      throw new UnauthorizedException('Refresh token is not valid');
    }
    if (session.expiresAt.getTime() < Date.now()) {
      await this.userService.deleteSession(session.id);
      throw new UnauthorizedException('Refresh token expired');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Refresh token is not valid');
    }

    const tokens = this.generateTokens(user);
    const rotated = await this.userService.rotateSession(
      session.id,
      oldHash,
      hashRefreshToken(tokens.refreshToken),
      tokens.refreshExpiresAt,
    );
    if (!rotated) {
      // Used by a concurrent request, or the session ended meanwhile
      throw new UnauthorizedException('Refresh token is not valid');
    }
    return this.toAuthResponse(user, tokens);
  }

  /** Ends all of the user's sessions (refresh and access tokens). */
  async logout(userId: number): Promise<void> {
    await this.userService.endSessions(userId);
  }

  async getProfile(userId: number): Promise<UserResponseDto> {
    const user = await this.userService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return this.toUserResponse(user);
  }

  /**
   * Changes the password, ends every existing session and returns a new
   * token pair so the caller stays logged in.
   */
  async changePassword(
    userId: number,
    dto: ChangePasswordDto,
  ): Promise<AuthResponseDto> {
    const user = await this.userService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const matches = await bcrypt.compare(dto.currentPassword, user.password);
    if (!matches) {
      throw new ForbiddenException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must differ from the current one',
      );
    }

    const changed = await this.userService.updatePassword(
      userId,
      await this.hashPassword(dto.newPassword),
      user.sessionVersion ?? 0,
    );
    if (!changed) {
      throw new UnauthorizedException('Please log in again');
    }
    // Reload: the update moved sessionVersion on, and the new tokens must
    // carry the new value
    const updated = await this.userService.findById(userId);
    if (!updated) {
      throw new UnauthorizedException('User not found');
    }
    return this.buildAuthResponse(updated);
  }

  private hashPassword(password: string): Promise<string> {
    const rounds = Number(this.configService.get('BCRYPT_ROUNDS')) || 10;
    return bcrypt.hash(password, rounds);
  }

  private toUserResponse(user: User): UserResponseDto {
    return {
      id: user.userId.toString(),
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
      createdAt: user.createdAt,
      roles: (user.roles ?? []).map((role) => role.name),
    };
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

  /** Issues a token pair for a new session (login, register, password change). */
  private async buildAuthResponse(user: User): Promise<AuthResponseDto> {
    const tokens = this.generateTokens(user);
    const started = await this.userService.startSession(
      user.userId,
      hashRefreshToken(tokens.refreshToken),
      tokens.refreshExpiresAt,
      user.sessionVersion ?? 0,
    );
    if (!started) {
      // The password or account status changed while this was in progress
      throw new UnauthorizedException('Please log in again');
    }
    return this.toAuthResponse(user, tokens);
  }

  private toAuthResponse(
    user: User,
    tokens: { accessToken: string; refreshToken: string },
  ): AuthResponseDto {
    return {
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      user: this.toUserResponse(user),
    };
  }

  private generateTokens(user: User): {
    accessToken: string;
    refreshToken: string;
    refreshExpiresAt: Date;
  } {
    const payload = {
      sub: user.userId,
      username: user.username,
      email: user.email,
      // Access tokens stop working once the user's sessionVersion moves on
      sv: user.sessionVersion ?? 0,
    };

    const accessToken = this.jwtService.sign(
      { ...payload, type: 'access' satisfies TokenType },
      {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ||
          '15m') as any,
      },
    );

    const refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') ||
      this.configService.get<string>('JWT_SECRET');
    const refreshExpiresIn =
      this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d';

    const refreshToken = this.jwtService.sign(
      // jti makes every refresh token unique, even two issued in the same
      // second, since the token's hash identifies its session
      { ...payload, type: 'refresh' satisfies TokenType, jti: randomUUID() },
      {
        secret: refreshSecret,
        expiresIn: refreshExpiresIn as any,
      },
    );

    const decoded = this.jwtService.decode(refreshToken) as { exp?: number };
    if (!decoded?.exp) {
      throw new Error('Refresh token was signed without an expiry');
    }
    const refreshExpiresAt = new Date(decoded.exp * 1000);

    return { accessToken, refreshToken, refreshExpiresAt };
  }
}
