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
    // iat has 1-second resolution: tokens issued in the same second as the
    // cutoff (e.g. the new pair returned by a password change) stay valid
    if (
      user.tokensValidAfter &&
      (payload.iat ?? 0) < Math.floor(user.tokensValidAfter.getTime() / 1000)
    ) {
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
