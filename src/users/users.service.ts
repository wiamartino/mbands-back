import { Injectable, NotFoundException } from '@nestjs/common';
import { Brackets, In } from 'typeorm';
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

  async setRoles(user: User, roles: Role[]): Promise<User> {
    user.roles = roles;
    return this.usersRepository.save(user);
  }

  /**
   * Records a new login: stores the device's refresh-token hash, updates
   * lastLoginAt, and drops the user's expired sessions and any beyond
   * MAX_SESSIONS_PER_USER (oldest first).
   */
  async startSession(
    userId: number,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.usersRepository.manager.transaction(async (manager) => {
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
    await this.endSessionsWith(userId, {});
  }

  async updatePassword(userId: number, passwordHash: string): Promise<void> {
    await this.endSessionsWith(userId, { password: passwordHash });
  }

  async setActive(userId: number, isActive: boolean): Promise<void> {
    if (isActive) {
      await this.usersRepository.update(userId, { isActive });
    } else {
      await this.endSessionsWith(userId, { isActive });
    }
  }

  /** Applies `changes` and ends all sessions, in one transaction. */
  private async endSessionsWith(
    userId: number,
    changes: Partial<Pick<User, 'password' | 'isActive'>>,
  ): Promise<void> {
    await this.usersRepository.manager.transaction(async (manager) => {
      await manager.update(User, userId, {
        ...changes,
        sessionVersion: () => '"sessionVersion" + 1',
      });
      await manager.delete(RefreshSession, { userId });
    });
  }
}
