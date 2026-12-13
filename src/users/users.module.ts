import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { RolesBootstrap } from './roles.bootstrap';
import { UsersController } from './users.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UsersRepository } from './users.repository';
import { Role } from './entities/role.entity';
import { RefreshSession } from './entities/refresh-session.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role, RefreshSession])],
  providers: [UsersService, UsersRepository, RolesBootstrap],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
