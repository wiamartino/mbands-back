import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { RoleName, hasRole } from './role-name.enum';

describe('hasRole', () => {
  it.each([
    [[RoleName.Admin], RoleName.Editor, true],
    [[RoleName.Admin], RoleName.Viewer, true],
    [[RoleName.Editor], RoleName.Editor, true],
    [[RoleName.Editor], RoleName.Admin, false],
    [[RoleName.Viewer], RoleName.Editor, false],
    [[RoleName.Viewer, RoleName.Editor], RoleName.Editor, true],
    [[], RoleName.Viewer, false],
    [['Admin'], RoleName.Viewer, false],
    [undefined, RoleName.Viewer, false],
  ])('%j meets %s: %s', (roles, required, expected) => {
    expect(hasRole(roles as string[] | undefined, required)).toBe(expected);
  });
});

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  const context = (roles?: string[]) =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({ user: roles ? { roles } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  afterEach(() => jest.restoreAllMocks());

  it('allows routes without a role requirement', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(context())).toBe(true);
  });

  it('allows a user whose role is high enough', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(RoleName.Editor);
    expect(guard.canActivate(context([RoleName.Admin]))).toBe(true);
  });

  it('forbids a user whose role is too low', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(RoleName.Admin);
    expect(() => guard.canActivate(context([RoleName.Editor]))).toThrow(
      ForbiddenException,
    );
  });

  it('forbids a request without a user', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(RoleName.Viewer);
    expect(() => guard.canActivate(context())).toThrow(ForbiddenException);
  });
});
