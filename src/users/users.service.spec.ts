import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { UsersRepository } from './users.repository';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { RefreshSession } from './entities/refresh-session.entity';
import { NotFoundException } from '@nestjs/common';
import { In } from 'typeorm';
import { RoleName } from '../auth/roles/role-name.enum';

// Stands in for the entity manager passed to a transaction callback
const deleteQuery = {
  delete: jest.fn().mockReturnThis(),
  from: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  andWhere: jest.fn().mockReturnThis(),
  execute: jest.fn(),
};
const tx = {
  insert: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  createQueryBuilder: jest.fn(() => deleteQuery),
};

const mockUsersRepository = {
  findOne: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  find: jest.fn(),
  manager: {
    find: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    transaction: jest.fn((work: (m: typeof tx) => unknown) => work(tx)),
  },
};

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: UsersRepository,
          useValue: mockUsersRepository,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('should find a user by username', async () => {
      const mockUser = { userId: 1, username: 'testuser', roles: [] };
      mockUsersRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.findOne('testuser');

      expect(mockUsersRepository.findOne).toHaveBeenCalledWith({
        where: { username: 'testuser' },
        relations: ['roles'],
      });
      expect(result).toEqual(mockUser);
    });

    it('should return undefined if user not found', async () => {
      mockUsersRepository.findOne.mockResolvedValue(undefined);

      const result = await service.findOne('nonexistent');

      expect(result).toBeUndefined();
    });
  });

  describe('findByEmail', () => {
    it('should find a user by email', async () => {
      const mockUser = { userId: 1, email: 'test@example.com', roles: [] };
      mockUsersRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.findByEmail('test@example.com');

      expect(mockUsersRepository.findOne).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
        relations: ['roles'],
      });
      expect(result).toEqual(mockUser);
    });

    it('should return undefined if email not found', async () => {
      mockUsersRepository.findOne.mockResolvedValue(undefined);

      const result = await service.findByEmail('notfound@example.com');

      expect(result).toBeUndefined();
    });
  });

  describe('findById', () => {
    it('should find a user by id', async () => {
      const mockUser = { userId: 1, username: 'testuser', roles: [] };
      mockUsersRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.findById(1);

      expect(mockUsersRepository.findOne).toHaveBeenCalledWith({
        where: { userId: 1 },
        relations: ['roles'],
      });
      expect(result).toEqual(mockUser);
    });

    it('should return undefined if user id not found', async () => {
      mockUsersRepository.findOne.mockResolvedValue(undefined);

      const result = await service.findById(999);

      expect(result).toBeUndefined();
    });
  });

  describe('create', () => {
    it('should create and save a new user', async () => {
      const newUser = {
        userId: 1,
        username: 'newuser',
        email: 'new@example.com',
      } as User;
      mockUsersRepository.save.mockResolvedValue(newUser);

      const result = await service.create(newUser);

      expect(mockUsersRepository.save).toHaveBeenCalledWith(newUser);
      expect(result).toEqual(newUser);
    });
  });

  describe('sessions', () => {
    const expiresAt = new Date('2030-01-01T00:00:00Z');

    it('startSession stores the hash, records the login and prunes', async () => {
      await service.startSession(3, 'hash', expiresAt);

      expect(tx.insert).toHaveBeenCalledWith(RefreshSession, {
        userId: 3,
        tokenHash: 'hash',
        expiresAt,
      });
      expect(tx.update).toHaveBeenCalledWith(User, 3, {
        lastLoginAt: expect.any(Date),
      });
      expect(deleteQuery.from).toHaveBeenCalledWith(RefreshSession);
      expect(deleteQuery.execute).toHaveBeenCalled();
    });

    it('findSessionByTokenHash loads the user with roles', async () => {
      await service.findSessionByTokenHash('hash');
      expect(mockUsersRepository.manager.findOne).toHaveBeenCalledWith(
        RefreshSession,
        { where: { tokenHash: 'hash' }, relations: { user: { roles: true } } },
      );
    });

    it('rotateSession only replaces the hash it was given', async () => {
      mockUsersRepository.manager.update.mockResolvedValue({ affected: 1 });

      await expect(
        service.rotateSession(7, 'old', 'new', expiresAt),
      ).resolves.toBe(true);
      expect(mockUsersRepository.manager.update).toHaveBeenCalledWith(
        RefreshSession,
        { id: 7, tokenHash: 'old' },
        { tokenHash: 'new', expiresAt, lastUsedAt: expect.any(Date) },
      );
    });

    it('rotateSession reports a token that was already used', async () => {
      mockUsersRepository.manager.update.mockResolvedValue({ affected: 0 });
      await expect(
        service.rotateSession(7, 'old', 'new', expiresAt),
      ).resolves.toBe(false);
    });
  });

  it('looks users up case-insensitively', async () => {
    mockUsersRepository.findOne.mockResolvedValue(null);

    await service.findOne(' Alice ');
    expect(mockUsersRepository.findOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { username: 'alice' } }),
    );

    await service.findByEmail('Alice@X.io');
    expect(mockUsersRepository.findOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { email: 'alice@x.io' } }),
    );
  });

  describe('findRoles', () => {
    it('returns roles by name', async () => {
      const roles = [{ id: 2, name: 'editor' }];
      mockUsersRepository.manager.find.mockResolvedValue(roles);

      await expect(
        service.findRoles([RoleName.Editor, RoleName.Editor]),
      ).resolves.toEqual(roles);
      expect(mockUsersRepository.manager.find).toHaveBeenCalledWith(Role, {
        where: { name: In(['editor']) },
      });
    });

    it('throws NotFoundException naming missing roles', async () => {
      mockUsersRepository.manager.find.mockResolvedValue([{ name: 'viewer' }]);
      await expect(
        service.findRoles([RoleName.Viewer, RoleName.Admin]),
      ).rejects.toThrow(new NotFoundException('Roles not found: admin'));
    });
  });

  describe('session control', () => {
    const bumpsVersion = {
      sessionVersion: expect.any(Function),
    };

    it('endSessions bumps sessionVersion and deletes all sessions', async () => {
      await service.endSessions(3);
      expect(tx.update).toHaveBeenCalledWith(User, 3, bumpsVersion);
      expect(tx.delete).toHaveBeenCalledWith(RefreshSession, { userId: 3 });
      expect(tx.update.mock.calls[0][2].sessionVersion()).toBe(
        '"sessionVersion" + 1',
      );
    });

    it('updatePassword stores the hash and ends sessions', async () => {
      await service.updatePassword(3, 'hash');
      expect(tx.update).toHaveBeenCalledWith(User, 3, {
        password: 'hash',
        ...bumpsVersion,
      });
      expect(tx.delete).toHaveBeenCalledWith(RefreshSession, { userId: 3 });
    });

    it('deactivating ends sessions; reactivating does not', async () => {
      await service.setActive(3, false);
      expect(tx.update).toHaveBeenCalledWith(User, 3, {
        isActive: false,
        ...bumpsVersion,
      });
      expect(tx.delete).toHaveBeenCalledWith(RefreshSession, { userId: 3 });

      await service.setActive(3, true);
      expect(mockUsersRepository.update).toHaveBeenLastCalledWith(3, {
        isActive: true,
      });
      expect(tx.update).toHaveBeenCalledTimes(1);
    });
  });
});
