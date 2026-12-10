import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { RoleName } from '../auth/roles/role-name.enum';
import { AuthUser } from '../auth/current-user.decorator';

describe('UsersController', () => {
  let controller: UsersController;
  let service: {
    findOne: jest.Mock;
    findAll: jest.Mock;
    findRoles: jest.Mock;
    setRoles: jest.Mock;
    setActive: jest.Mock;
  };

  const viewer: AuthUser = {
    userId: 2,
    username: 'viewer',
    email: 'v@example.com',
    roles: [RoleName.Viewer],
  };
  const admin: AuthUser = {
    userId: 1,
    username: 'admin',
    email: 'a@example.com',
    roles: [RoleName.Admin],
  };

  const storedUser = (username: string) =>
    ({
      userId: 3,
      username,
      email: `${username}@example.com`,
      password: '$2b$10$hash',
      refreshTokenHash: 'abc',
      refreshTokenExpiresAt: new Date(),
      tokensValidAfter: new Date(),
      roles: [],
    }) as unknown as User;

  const expectNoSecrets = (result: object) => {
    for (const key of [
      'password',
      'refreshTokenHash',
      'refreshTokenExpiresAt',
      'tokensValidAfter',
    ]) {
      expect(result).not.toHaveProperty(key);
    }
  };

  beforeEach(async () => {
    service = {
      findOne: jest.fn(),
      findAll: jest.fn(),
      findRoles: jest.fn(),
      setRoles: jest.fn(),
      setActive: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: service }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  describe('findOne', () => {
    it('lets a user read their own profile without secrets', async () => {
      service.findOne.mockResolvedValue(storedUser('viewer'));

      const result = await controller.findOne('viewer', viewer);

      expect(service.findOne).toHaveBeenCalledWith('viewer');
      expect(result).toHaveProperty('username', 'viewer');
      expectNoSecrets(result);
    });

    it("forbids reading someone else's profile", async () => {
      await expect(controller.findOne('other', viewer)).rejects.toThrow(
        ForbiddenException,
      );
      expect(service.findOne).not.toHaveBeenCalled();
    });

    it('lets an admin read any profile', async () => {
      service.findOne.mockResolvedValue(storedUser('other'));
      await expect(controller.findOne('other', admin)).resolves.toHaveProperty(
        'username',
        'other',
      );
    });

    it('returns 404 for an unknown user', async () => {
      service.findOne.mockResolvedValue(null);
      await expect(controller.findOne('ghost', admin)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAll', () => {
    it('lists users without secrets', async () => {
      service.findAll.mockResolvedValue([storedUser('a'), storedUser('b')]);

      const result = await controller.findAll({ page: 2, limit: 5 });

      expect(service.findAll).toHaveBeenCalledWith(5, 5);
      expect(result).toHaveLength(2);
      result.forEach(expectNoSecrets);
    });
  });

  describe('setRoles', () => {
    it('replaces the roles of a user', async () => {
      const user = storedUser('bob');
      const roles = [{ id: 2, name: RoleName.Editor }];
      service.findOne.mockResolvedValue(user);
      service.findRoles.mockResolvedValue(roles);
      service.setRoles.mockResolvedValue({ ...user, roles });

      const result = await controller.setRoles(
        'bob',
        { roles: [RoleName.Editor] },
        admin,
      );

      expect(service.findRoles).toHaveBeenCalledWith([RoleName.Editor]);
      expect(service.setRoles).toHaveBeenCalledWith(user, roles);
      expect(result.roles).toEqual(roles);
      expectNoSecrets(result);
    });

    it('prevents admins from removing their own admin role', async () => {
      await expect(
        controller.setRoles('admin', { roles: [RoleName.Editor] }, admin),
      ).rejects.toThrow(BadRequestException);
      expect(service.setRoles).not.toHaveBeenCalled();
    });

    it('returns 404 for an unknown user', async () => {
      service.findOne.mockResolvedValue(null);
      await expect(
        controller.setRoles('ghost', { roles: [RoleName.Viewer] }, admin),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('setStatus', () => {
    it('deactivates another user', async () => {
      const user = storedUser('bob');
      service.findOne.mockResolvedValue(user);

      await controller.setStatus('bob', { isActive: false }, admin);

      expect(service.setActive).toHaveBeenCalledWith(user.userId, false);
    });

    it('prevents admins from deactivating themselves', async () => {
      await expect(
        controller.setStatus('admin', { isActive: false }, admin),
      ).rejects.toThrow(BadRequestException);
      expect(service.setActive).not.toHaveBeenCalled();
    });
  });
});
