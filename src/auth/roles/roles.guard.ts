import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRED_ROLE_KEY } from './require-role.decorator';
import { RoleName, hasRole } from './role-name.enum';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<RoleName | undefined>(
      REQUIRED_ROLE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required) {
      return true;
    }

    const user = context.switchToHttp().getRequest().user as
      | { roles?: string[] }
      | undefined;
    if (!hasRole(user?.roles, required)) {
      throw new ForbiddenException(`Requires the ${required} role`);
    }
    return true;
  }
}
