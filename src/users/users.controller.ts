import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { User } from '../users/entities/user.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/roles.guard';
import { RequireRole } from '../auth/roles/require-role.decorator';
import { RoleName, hasRole } from '../auth/roles/role-name.enum';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { ApiErrors } from '../common/api-errors';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { buildPaginationParams } from '../common/pagination';
import { SetRolesDto } from './dto/set-roles.dto';
import { SetStatusDto } from './dto/set-status.dto';
import { normalizeIdentifier } from '../common/transformers/normalize-identifier';

export type PublicUser = Omit<User, 'password' | 'sessionVersion'>;

const SECRET_FIELDS = ['password', 'sessionVersion'] as const;

/** Never expose credential material, even if serialization is bypassed. */
function toPublicUser(user: User): PublicUser {
  const safe: Partial<User> = { ...user };
  for (const field of SECRET_FIELDS) {
    delete safe[field];
  }
  return safe as PublicUser;
}

@ApiTags('Users')
@ApiBearerAuth('access-token')
@ApiErrors(401, 429)
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @ApiErrors(400)
  @Get()
  @RequireRole(RoleName.Admin)
  async findAll(
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ): Promise<PublicUser[]> {
    const { skip, take } = buildPaginationParams(pagination);
    const users = await this.usersService.findAll(skip, take);
    return users.map(toPublicUser);
  }

  /** A user can read their own profile; admins can read anyone's. */
  @ApiErrors(400, 403, 404)
  @Get(':username')
  async findOne(
    @Param('username') username: string,
    @CurrentUser() current: AuthUser,
  ): Promise<PublicUser> {
    const isSelf = current?.username === normalizeIdentifier(username);
    if (!isSelf && !hasRole(current?.roles, RoleName.Admin)) {
      throw new ForbiddenException('You can only view your own profile');
    }
    return toPublicUser(await this.findOrFail(username));
  }

  @ApiErrors(400, 404, 409)
  @Put(':username/roles')
  @RequireRole(RoleName.Admin)
  async setRoles(
    @Param('username') username: string,
    @Body() dto: SetRolesDto,
    @CurrentUser() current: AuthUser,
  ): Promise<PublicUser> {
    // Prevent admins from locking themselves out by accident
    if (
      current.username === normalizeIdentifier(username) &&
      !dto.roles.includes(RoleName.Admin)
    ) {
      throw new BadRequestException('You cannot remove your own admin role');
    }
    const user = await this.findOrFail(username);
    const roles = await this.usersService.findRoles(dto.roles);
    return toPublicUser(await this.usersService.setRoles(user.userId, roles));
  }

  @ApiErrors(400, 404, 409)
  @Patch(':username/status')
  @RequireRole(RoleName.Admin)
  async setStatus(
    @Param('username') username: string,
    @Body() dto: SetStatusDto,
    @CurrentUser() current: AuthUser,
  ): Promise<PublicUser> {
    if (current.username === normalizeIdentifier(username) && !dto.isActive) {
      throw new BadRequestException('You cannot deactivate your own account');
    }
    const user = await this.findOrFail(username);
    await this.usersService.setActive(user.userId, dto.isActive);
    return toPublicUser(await this.findOrFail(username));
  }

  private async findOrFail(username: string): Promise<User> {
    const user = await this.usersService.findOne(username);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }
}
