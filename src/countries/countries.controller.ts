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
import { CountriesService } from './countries.service';
import { CreateCountryDto } from './dto/create-country.dto';
import { UpdateCountryDto } from './dto/update-country.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/roles.guard';
import { RequireRole } from '../auth/roles/require-role.decorator';
import { RoleName } from '../auth/roles/role-name.enum';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ParseIdPipe } from '../common/int-range';

@ApiTags('Countries')
@ApiBearerAuth('access-token')
@Controller('countries')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CountriesController {
  constructor(private readonly countriesService: CountriesService) {}

  @RequireRole(RoleName.Admin)
  @Post()
  create(@Body() createCountryDto: CreateCountryDto) {
    return this.countriesService.create(createCountryDto);
  }

  @Get()
  findAll(@Query() pagination: PaginationQueryDto = new PaginationQueryDto()) {
    return this.countriesService.findAll(pagination);
  }

  @Get('search/name/:name')
  findByName(@Param('name') name: string) {
    return this.countriesService.findByName(name);
  }

  @Get('search/region/:region')
  findByRegion(@Param('region') region: string) {
    return this.countriesService.findByRegion(region);
  }

  @Get('code/:code')
  findByCode(@Param('code') code: string) {
    return this.countriesService.findByCode(code);
  }

  @Get(':id')
  findOne(@Param('id', ParseIdPipe) id: number) {
    return this.countriesService.findOne(id);
  }

  @RequireRole(RoleName.Admin)
  @Patch(':id')
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() updateCountryDto: UpdateCountryDto,
  ) {
    return this.countriesService.update(id, updateCountryDto);
  }

  @RequireRole(RoleName.Admin)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    await this.countriesService.remove(id);
  }

  @RequireRole(RoleName.Admin)
  @Patch(':id/deactivate')
  softRemove(@Param('id', ParseIdPipe) id: number) {
    return this.countriesService.softRemove(id);
  }
}
