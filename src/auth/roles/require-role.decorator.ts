import { SetMetadata } from '@nestjs/common';
import { RoleName } from './role-name.enum';

export const REQUIRED_ROLE_KEY = 'requiredRole';

/**
 * Minimum role needed for a route (or every route of a controller).
 * Higher roles pass too. Needs JwtAuthGuard to run first.
 */
export const RequireRole = (role: RoleName) =>
  SetMetadata(REQUIRED_ROLE_KEY, role);
