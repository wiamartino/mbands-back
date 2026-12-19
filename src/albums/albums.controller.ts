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
import { AlbumsService } from './albums.service';
import { CreateAlbumDto } from './dto/create-album.dto';
import { UpdateAlbumDto } from './dto/update-album.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/roles.guard';
import { RequireRole } from '../auth/roles/require-role.decorator';
import { RoleName } from '../auth/roles/role-name.enum';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ParseIdPipe } from '../common/int-range';

@ApiTags('Albums')
@ApiBearerAuth('access-token')
@Controller('albums')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AlbumsController {
  constructor(private readonly albumsService: AlbumsService) {}

  @RequireRole(RoleName.Editor)
  @Post()
  create(@Body() createAlbumDto: CreateAlbumDto) {
    return this.albumsService.create(createAlbumDto);
  }

  @Get()
  findAll(@Query() pagination: PaginationQueryDto = new PaginationQueryDto()) {
    return this.albumsService.findAll(pagination);
  }

  @Get(':id')
  findOne(@Param('id', ParseIdPipe) id: number) {
    return this.albumsService.findOne(id);
  }

  @Get('/band/:id')
  findB(
    @Param('id', ParseIdPipe) id: number,
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    return this.albumsService.findByBandId(id, pagination);
  }

  @RequireRole(RoleName.Editor)
  @Patch(':id')
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() updateAlbumDto: UpdateAlbumDto,
  ) {
    return this.albumsService.update(id, updateAlbumDto);
  }

  @RequireRole(RoleName.Admin)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    await this.albumsService.remove(id);
  }
}
