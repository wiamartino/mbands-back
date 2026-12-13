import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { AuthUser } from './current-user.decorator';
import type { TokenType } from './auth.service';

interface JwtPayload {
  sub: number;
  username: string;
  email: string;
  iat?: number;
  type?: TokenType;
  /** The user's sessionVersion when the token was issued. */
  sv?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private usersService: UsersService,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    // Refresh tokens (and tokens issued before the type claim) are not
    // access tokens, even when both are signed with the same secret
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type');
    }

    // Loaded on every request so role changes and deactivation apply at once
    const user = await this.usersService.findById(payload.sub);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }
    // Logout, password change and deactivation move sessionVersion on,
    // which ends every access token issued before, to the exact request
    if (payload.sv !== user.sessionVersion) {
      throw new UnauthorizedException('Session has ended, please log in again');
    }

    return {
      userId: user.userId,
      username: user.username,
      email: user.email,
      roles: (user.roles ?? []).map((role) => role.name),
    };
  }
}
