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
import { ApiErrors } from '../common/api-errors';
import { ParseIdPipe } from '../common/int-range';

@ApiTags('Albums')
@ApiBearerAuth('access-token')
@ApiErrors(401, 429)
@Controller('albums')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AlbumsController {
  constructor(private readonly albumsService: AlbumsService) {}

  @RequireRole(RoleName.Editor)
  @ApiErrors(400, 404)
  @Post()
  create(@Body() createAlbumDto: CreateAlbumDto) {
    return this.albumsService.create(createAlbumDto);
  }

  @ApiErrors(400)
  @Get()
  findAll(@Query() pagination: PaginationQueryDto = new PaginationQueryDto()) {
    return this.albumsService.findAll(pagination);
  }

  @ApiErrors(400, 404)
  @Get(':id')
  findOne(@Param('id', ParseIdPipe) id: number) {
    return this.albumsService.findOne(id);
  }

  @ApiErrors(400, 404)
  @Get('/band/:id')
  findB(
    @Param('id', ParseIdPipe) id: number,
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    return this.albumsService.findByBandId(id, pagination);
  }

  @RequireRole(RoleName.Editor)
  @ApiErrors(400, 404, 409)
  @Patch(':id')
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() updateAlbumDto: UpdateAlbumDto,
  ) {
    return this.albumsService.update(id, updateAlbumDto);
  }

  @RequireRole(RoleName.Admin)
  @ApiErrors(400, 404, 409)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    await this.albumsService.remove(id);
  }
}
