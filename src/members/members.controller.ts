import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { MembersService } from './members.service';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/roles.guard';
import { RequireRole } from '../auth/roles/require-role.decorator';
import { RoleName } from '../auth/roles/role-name.enum';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ApiErrors } from '../common/api-errors';
import { ParseIdPipe } from '../common/int-range';

@ApiTags('Members')
@ApiBearerAuth('access-token')
@ApiErrors(401, 429)
@Controller('members')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @RequireRole(RoleName.Editor)
  @ApiErrors(400, 404)
  @Post()
  create(@Body() createMemberDto: CreateMemberDto) {
    return this.membersService.create(createMemberDto);
  }

  @ApiErrors(400)
  @Get()
  findAll(@Query() pagination: PaginationQueryDto = new PaginationQueryDto()) {
    return this.membersService.findAll(pagination);
  }

  @ApiErrors(400, 404)
  @Get(':id')
  findOne(@Param('id', ParseIdPipe) id: number) {
    return this.membersService.findOne(id);
  }

  @RequireRole(RoleName.Editor)
  @ApiErrors(400, 404)
  @Patch(':id')
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() updateMemberDto: UpdateMemberDto,
  ) {
    return this.membersService.update(id, updateMemberDto);
  }

  @RequireRole(RoleName.Admin)
  @ApiErrors(400, 404, 409)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    await this.membersService.remove(id);
  }
}
