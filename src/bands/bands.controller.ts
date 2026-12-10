import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { BandsService } from './bands.service';
import { CreateBandDto } from './dto/create-band.dto';
import { UpdateBandDto } from './dto/update-band.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

@Controller('bands')
@UseGuards(JwtAuthGuard)
export class BandsController {
  constructor(private readonly bandsService: BandsService) {}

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
    @Param('year', ParseIntPipe) year: number,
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
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.bandsService.findOne(id);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateBandDto: UpdateBandDto,
  ) {
    return this.bandsService.update(id, updateBandDto);
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    return this.bandsService.remove(id);
  }
}
