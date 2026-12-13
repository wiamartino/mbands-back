import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBandDto } from './dto/create-band.dto';
import { UpdateBandDto } from './dto/update-band.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Band } from './entities/band.entity';
import { Country } from '../countries/entities/country.entity';
import { Repository, UpdateResult } from 'typeorm';
import { idempotentSoftDelete } from '../common/soft-delete';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { buildPaginationParams } from '../common/pagination';
import { optimisticUpdate, definedOnly } from '../common/optimistic-update';
import { BandsRepository } from './bands.repository';

@Injectable()
export class BandsService {
  constructor(
    private readonly bandsRepository: BandsRepository,
    @InjectRepository(Country)
    private readonly countriesRepository: Repository<Country>,
  ) {}

  private async findCountryOrFail(countryId: number): Promise<Country> {
    const country = await this.countriesRepository.findOne({
      where: { id: countryId },
    });
    if (!country) {
      throw new NotFoundException(`Country with ID ${countryId} not found`);
    }
    return country;
  }

  async create(createBandDto: CreateBandDto): Promise<Band> {
    const { countryId, ...fields } = createBandDto;
    const country = await this.findCountryOrFail(countryId);

    const band = this.bandsRepository.create({ ...fields, country });
    return this.bandsRepository.save(band);
  }

  async findAll(pagination?: PaginationQueryDto): Promise<Band[]> {
    const { skip, take } = buildPaginationParams(pagination);
    return this.bandsRepository.findAllWithRelations(skip, take);
  }

  async findOne(id: number): Promise<Band> {
    const band = await this.bandsRepository.findOneWithRelations(id);
    if (!band) {
      throw new NotFoundException('Band not found');
    }
    return band;
  }

  async update(id: number, updateBandDto: UpdateBandDto): Promise<Band> {
    const { countryId, version, ...fields } = updateBandDto;
    const changes: Record<string, unknown> = definedOnly(fields);
    if (countryId !== undefined) {
      changes.country = await this.findCountryOrFail(countryId);
    }

    await optimisticUpdate(
      this.bandsRepository as unknown as Repository<Band>,
      id,
      changes,
      'Band',
      version,
    );
    return this.findOne(id);
  }

  async remove(id: number): Promise<UpdateResult> {
    return idempotentSoftDelete(
      this.bandsRepository as unknown as Repository<Band>,
      id,
    );
  }

  async searchByName(
    name: string,
    pagination?: PaginationQueryDto,
  ): Promise<Band[]> {
    const { skip, take } = buildPaginationParams(pagination);
    return this.bandsRepository.findByNamePattern(name, skip, take);
  }

  async searchByFirstLetter(
    firstLetter: string,
    pagination?: PaginationQueryDto,
  ): Promise<Band[]> {
    const { skip, take } = buildPaginationParams(pagination);
    return this.bandsRepository.findByFirstLetter(firstLetter, skip, take);
  }

  async findByGenre(
    genre: string,
    pagination?: PaginationQueryDto,
  ): Promise<Band[]> {
    const { skip, take } = buildPaginationParams(pagination);
    return this.bandsRepository.findByGenre(genre, skip, take);
  }

  async findByYear(
    year: number,
    pagination?: PaginationQueryDto,
  ): Promise<Band[]> {
    const { skip, take } = buildPaginationParams(pagination);
    return this.bandsRepository.findByYear(year, skip, take);
  }

  async findByCountry(
    countryName: string,
    pagination?: PaginationQueryDto,
  ): Promise<Band[]> {
    const { skip, take } = buildPaginationParams(pagination);
    return this.bandsRepository.findByCountry(countryName, skip, take);
  }
}
