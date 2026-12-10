import { Injectable, NotFoundException } from '@nestjs/common';
import { In } from 'typeorm';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { UsersRepository } from './users.repository';
import { RoleName } from '../auth/roles/role-name.enum';

@Injectable()
export class UsersService {
  constructor(private usersRepository: UsersRepository) {}

  async findOne(username: string): Promise<User | undefined> {
    return this.usersRepository.findOne({
      where: { username },
      relations: ['roles'],
    });
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return this.usersRepository.findOne({
      where: { email },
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

  async updateLastLogin(userId: number): Promise<void> {
    await this.usersRepository.update(userId, {
      lastLoginAt: new Date(),
    });
  }

  async updateRefreshToken(
    userId: number,
    refreshTokenHash: string | null,
    refreshTokenExpiresAt?: Date | null,
  ): Promise<void> {
    await this.usersRepository.update(userId, {
      refreshTokenHash,
      refreshTokenExpiresAt: refreshTokenExpiresAt ?? null,
    });
  }

  async updateRefreshTokenAndLastLogin(
    userId: number,
    refreshTokenHash: string | null,
    refreshTokenExpiresAt?: Date | null,
  ): Promise<void> {
    // Atomic update to prevent concurrent login race conditions
    // Both fields are updated in a single database operation
    await this.usersRepository.update(userId, {
      refreshTokenHash,
      refreshTokenExpiresAt: refreshTokenExpiresAt ?? null,
      lastLoginAt: new Date(),
    });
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
   * Ends every session of the user: clears the stored refresh token and
   * rejects access tokens issued before now.
   */
  async endSessions(userId: number): Promise<void> {
    await this.usersRepository.update(userId, {
      refreshTokenHash: null,
      refreshTokenExpiresAt: null,
      tokensValidAfter: new Date(),
    });
  }

  async updatePassword(userId: number, passwordHash: string): Promise<void> {
    await this.usersRepository.update(userId, {
      password: passwordHash,
      refreshTokenHash: null,
      refreshTokenExpiresAt: null,
      tokensValidAfter: new Date(),
    });
  }

  async setActive(userId: number, isActive: boolean): Promise<void> {
    await this.usersRepository.update(
      userId,
      isActive
        ? { isActive }
        : {
            isActive,
            refreshTokenHash: null,
            refreshTokenExpiresAt: null,
            tokensValidAfter: new Date(),
          },
    );
  }
}
