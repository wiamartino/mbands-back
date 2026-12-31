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
import { SongsService } from './songs.service';
import { CreateSongDto } from './dto/create-song.dto';
import { UpdateSongDto } from './dto/update-song.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/roles.guard';
import { RequireRole } from '../auth/roles/require-role.decorator';
import { RoleName } from '../auth/roles/role-name.enum';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ApiErrors } from '../common/api-errors';
import { ParseIdPipe } from '../common/int-range';

@ApiTags('Songs')
@ApiBearerAuth('access-token')
@ApiErrors(401, 429)
@Controller('songs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SongsController {
  constructor(private readonly songsService: SongsService) {}

  @RequireRole(RoleName.Editor)
  @ApiErrors(400, 404)
  @Post()
  create(@Body() createSongDto: CreateSongDto) {
    return this.songsService.create(createSongDto);
  }

  @ApiErrors(400)
  @Get()
  findAll(@Query() pagination: PaginationQueryDto = new PaginationQueryDto()) {
    return this.songsService.findAll(pagination);
  }

  @ApiErrors(400, 404)
  @Get(':id')
  findOne(@Param('id', ParseIdPipe) id: number) {
    return this.songsService.findOne(id);
  }

  @RequireRole(RoleName.Editor)
  @ApiErrors(400, 404)
  @Patch(':id')
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() updateSongDto: UpdateSongDto,
  ) {
    return this.songsService.update(id, updateSongDto);
  }

  @RequireRole(RoleName.Admin)
  @ApiErrors(400, 404, 409)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    await this.songsService.remove(id);
  }
}
