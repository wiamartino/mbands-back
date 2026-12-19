import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { BandsService } from './bands.service';
import { CreateBandDto } from './dto/create-band.dto';
import { UpdateBandDto } from './dto/update-band.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/roles.guard';
import { RequireRole } from '../auth/roles/require-role.decorator';
import { RoleName } from '../auth/roles/role-name.enum';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ParseIdPipe } from '../common/int-range';

@ApiTags('Bands')
@ApiBearerAuth('access-token')
@Controller('bands')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BandsController {
  constructor(private readonly bandsService: BandsService) {}

  @RequireRole(RoleName.Editor)
  @Post()
  async create(@Body() createBandDto: CreateBandDto) {
    return this.bandsService.create(createBandDto);
  }

  @Get()
  async findAll(
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    return this.bandsService.findAll(pagination);
  }

  @Get('search/:name')
  async searchByName(
    @Param('name') name: string,
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    return this.bandsService.searchByName(name, pagination);
  }

  @Get('lists/:firstLetter')
  async searchByFirstLetter(
    @Param('firstLetter') firstLetter: string,
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    // One character (counted as a code point, so "é" or "ü" are one)
    if ([...firstLetter].length !== 1 || !firstLetter.trim()) {
      throw new BadRequestException('firstLetter must be a single character');
    }
    return this.bandsService.searchByFirstLetter(firstLetter, pagination);
  }

  @Get('genre/:genre')
  async findByGenre(
    @Param('genre') genre: string,
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    return this.bandsService.findByGenre(genre, pagination);
  }

  @Get('year/:year')
  async findByYear(
    @Param('year', ParseIdPipe) year: number,
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    return this.bandsService.findByYear(year, pagination);
  }

  @Get('country/:country')
  async findByCountry(
    @Param('country') country: string,
    @Query() pagination: PaginationQueryDto = new PaginationQueryDto(),
  ) {
    return this.bandsService.findByCountry(country, pagination);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIdPipe) id: number) {
    return this.bandsService.findOne(id);
  }

  @RequireRole(RoleName.Editor)
  @Patch(':id')
  async update(
    @Param('id', ParseIdPipe) id: number,
    @Body() updateBandDto: UpdateBandDto,
  ) {
    return this.bandsService.update(id, updateBandDto);
  }

  @RequireRole(RoleName.Admin)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    await this.bandsService.remove(id);
  }
}
