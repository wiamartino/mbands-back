import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/** Shape of request.user set by JwtStrategy.validate(). */
export interface AuthUser {
  userId: number;
  username: string;
  email: string;
  roles: string[];
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest().user,
);
