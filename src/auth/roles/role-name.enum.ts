/**
 * Roles are hierarchical: each role includes every permission of the roles
 * ranked below it (admin > editor > viewer).
 */
export enum RoleName {
  Viewer = 'viewer',
  Editor = 'editor',
  Admin = 'admin',
}

const RANK: Record<RoleName, number> = {
  [RoleName.Viewer]: 1,
  [RoleName.Editor]: 2,
  [RoleName.Admin]: 3,
};

/** Role assigned to newly registered users. */
export const DEFAULT_ROLE = RoleName.Viewer;

export function isRoleName(value: unknown): value is RoleName {
  return Object.values(RoleName).includes(value as RoleName);
}

/** True if any of the user's roles ranks at or above the required role. */
export function hasRole(
  userRoles: ReadonlyArray<string> | undefined,
  required: RoleName,
): boolean {
  return (userRoles ?? []).some(
    (name) => isRoleName(name) && RANK[name] >= RANK[required],
  );
}
