import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Brackets, EntityManager, In, Not } from 'typeorm';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { RefreshSession } from './entities/refresh-session.entity';

/** Logged-in devices kept per user; logging in on another drops the oldest. */
export const MAX_SESSIONS_PER_USER = 10;
import { UsersRepository } from './users.repository';
import { RoleName } from '../auth/roles/role-name.enum';
import { normalizeIdentifier } from '../common/transformers/normalize-identifier';

@Injectable()
export class UsersService {
  constructor(private usersRepository: UsersRepository) {}

  async findOne(username: string): Promise<User | undefined> {
    return this.usersRepository.findOne({
      where: { username: normalizeIdentifier(username) },
      relations: ['roles'],
    });
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return this.usersRepository.findOne({
      where: { email: normalizeIdentifier(email) },
      relations: ['roles'],
    });
  }

  async findById(userId: number): Promise<User | undefined> {
    return this.usersRepository.findOne({
      where: { userId },
      relations: ['roles'],
    });
  }

  async create(user: User): Promise<User> {
    return this.usersRepository.save(user);
  }

  async findAll(skip: number, take: number): Promise<User[]> {
    return this.usersRepository.find({
      skip,
      take,
      order: { createdAt: 'ASC', userId: 'ASC' },
      relations: ['roles'],
    });
  }

  /** Loads roles by name; 404 if any is missing from the role table. */
  async findRoles(names: RoleName[]): Promise<Role[]> {
    const unique = [...new Set(names)];
    const roles = await this.usersRepository.manager.find(Role, {
      where: { name: In(unique) },
    });
    if (roles.length !== unique.length) {
      const found = new Set(roles.map((r) => r.name));
      const missing = unique.filter((n) => !found.has(n));
      throw new NotFoundException(`Roles not found: ${missing.join(', ')}`);
    }
    return roles;
  }

  /**
   * Replaces the user's roles. Changes run one at a time (see
   * lockForAccessChange), so overlapping ones can't leave both sets.
   */
  async setRoles(userId: number, roles: Role[]): Promise<User> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const user = await this.lockForAccessChange(manager, userId);
      if (!roles.some((role) => role.name === RoleName.Admin)) {
        await this.assertNotLastAdmin(manager, user);
      }
      user.roles = roles;
      return manager.save(user);
    });
  }

  /**
   * Locks the admin role row, so that only one role or status change runs at
   * a time across all users, then the user, and loads the user as it is now.
   */
  private async lockForAccessChange(
    manager: EntityManager,
    userId: number,
  ): Promise<User> {
    await manager.findOne(Role, {
      where: { name: RoleName.Admin },
      lock: { mode: 'pessimistic_write' },
    });
    // Keeps a password change or login from overlapping. PostgreSQL can't
    // lock the outer join that loads the roles, hence two queries
    await manager.findOne(User, {
      where: { userId },
      lock: { mode: 'pessimistic_write' },
    });
    const user = await manager.findOne(User, {
      where: { userId },
      relations: { roles: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  /** 409 if `user` is the only active admin left. */
  private async assertNotLastAdmin(
    manager: EntityManager,
    user: User,
  ): Promise<void> {
    const isActiveAdmin =
      user.isActive && user.roles.some((role) => role.name === RoleName.Admin);
    if (!isActiveAdmin) {
      return;
    }
    const others = await manager.count(User, {
      where: {
        userId: Not(user.userId),
        isActive: true,
        roles: { name: RoleName.Admin },
      },
    });
    if (others === 0) {
      throw new ConflictException('The last active admin cannot be removed');
    }
  }

  /**
   * Records a new login: stores the device's refresh-token hash, updates
   * lastLoginAt, and drops the user's expired sessions and any beyond
   * MAX_SESSIONS_PER_USER (oldest first).
   *
   * Returns false, storing nothing, if the user was deactivated or their
   * sessions were ended (e.g. by a password change) after `sessionVersion`
   * was read, i.e. while this login was being checked.
   */
  async startSession(
    userId: number,
    tokenHash: string,
    expiresAt: Date,
    sessionVersion: number,
  ): Promise<boolean> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user?.isActive || user.sessionVersion !== sessionVersion) {
        return false;
      }
      await manager.insert(RefreshSession, { userId, tokenHash, expiresAt });
      await manager.update(User, userId, { lastLoginAt: new Date() });
      await manager
        .createQueryBuilder()
        .delete()
        .from(RefreshSession)
        .where('user_id = :userId', { userId })
        .andWhere(
          new Brackets((qb) =>
            // A JS date, written the same way as expiresAt, so the
            // database time zone does not matter
            qb.where('"expiresAt" < :now', { now: new Date() }).orWhere(
              `id NOT IN (
                SELECT id FROM refresh_session
                WHERE user_id = :userId
                ORDER BY "createdAt" DESC, id DESC
                LIMIT :max)`,
              { max: MAX_SESSIONS_PER_USER },
            ),
          ),
        )
        .execute();
      return true;
    });
  }

  /** The session a refresh token belongs to, with its user and roles. */
  async findSessionByTokenHash(
    tokenHash: string,
  ): Promise<RefreshSession | null> {
    return this.usersRepository.manager.findOne(RefreshSession, {
      where: { tokenHash },
      relations: { user: { roles: true } },
    });
  }

  /**
   * Replaces a session's refresh token. Only succeeds if the session still
   * holds `oldHash`, so a refresh token can be used once even when two
   * requests race; returns false otherwise.
   */
  async rotateSession(
    sessionId: number,
    oldHash: string,
    newHash: string,
    expiresAt: Date,
  ): Promise<boolean> {
    const result = await this.usersRepository.manager.update(
      RefreshSession,
      { id: sessionId, tokenHash: oldHash },
      { tokenHash: newHash, expiresAt, lastUsedAt: new Date() },
    );
    return result.affected === 1;
  }

  async deleteSession(sessionId: number): Promise<void> {
    await this.usersRepository.manager.delete(RefreshSession, {
      id: sessionId,
    });
  }

  /**
   * Ends every session of the user: deletes all refresh sessions and moves
   * sessionVersion on, which invalidates all access tokens issued so far.
   */
  async endSessions(userId: number): Promise<void> {
    await this.usersRepository.manager.transaction((manager) =>
      this.endSessionsWith(manager, { userId }, {}),
    );
  }

  /**
   * Returns false, changing nothing, if the user's sessions were ended (e.g.
   * by another password change) after `sessionVersion` was read.
   */
  async updatePassword(
    userId: number,
    passwordHash: string,
    sessionVersion: number,
  ): Promise<boolean> {
    return this.usersRepository.manager.transaction((manager) =>
      this.endSessionsWith(
        manager,
        { userId, sessionVersion },
        { password: passwordHash },
      ),
    );
  }

  async setActive(userId: number, isActive: boolean): Promise<void> {
    await this.usersRepository.manager.transaction(async (manager) => {
      const user = await this.lockForAccessChange(manager, userId);
      if (isActive) {
        await manager.update(User, { userId }, { isActive });
      } else {
        await this.assertNotLastAdmin(manager, user);
        await this.endSessionsWith(manager, { userId }, { isActive });
      }
    });
  }

  /**
   * Applies `changes` to the user matching `where` and ends all their
   * sessions. Call it in a transaction. Returns false if no user matched.
   */
  private async endSessionsWith(
    manager: EntityManager,
    where: { userId: number; sessionVersion?: number },
    changes: Partial<Pick<User, 'password' | 'isActive'>>,
  ): Promise<boolean> {
    const { affected } = await manager.update(User, where, {
      ...changes,
      sessionVersion: () => '"sessionVersion" + 1',
    });
    if (affected === 0) {
      return false;
    }
    await manager.delete(RefreshSession, { userId: where.userId });
    return true;
  }
}
