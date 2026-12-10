import {
  Controller,
  Get,
  NotFoundException,
  Param,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { User } from '../users/entities/user.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

export type PublicUser = Omit<
  User,
  'password' | 'refreshTokenHash' | 'refreshTokenExpiresAt'
>;

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':username')
  async findOne(@Param('username') username: string): Promise<PublicUser> {
    const user = await this.usersService.findOne(username);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    // Never expose credential material, even if serialization is bypassed
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, refreshTokenHash, refreshTokenExpiresAt, ...safe } = user;
    return safe;
  }
}
