import { Repository, DataSource } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { Country } from './entities/country.entity';
import { escapeLike } from '../common/relations';

@Injectable()
export class CountriesRepository extends Repository<Country> {
  constructor(private dataSource: DataSource) {
    super(Country, dataSource.createEntityManager());
  }

  /**
   * Find all active countries with relations
   */
  async findAllActive(skip: number, take: number): Promise<Country[]> {
    return this.find({
      skip,
      take,
      order: { createdAt: 'ASC', id: 'ASC' },
      // Lists return countries only; bands/events are on the detail endpoint
      where: { isActive: true },
    });
  }

  /**
   * Find one active country with relations
   */
  /** Active or not: lists and search hide inactive countries, lookups don't */
  async findOneWithRelations(id: number): Promise<Country | null> {
    return this.findOne({
      where: { id },
      relations: {
        bands: true,
        events: { band: true },
      },
      relationLoadStrategy: 'query',
    });
  }

  /**
   * Find country by name
   */
  async findByName(name: string): Promise<Country | null> {
    return this.findOne({
      where: { name },
    });
  }

  /**
   * Find country by code
   */
  async findByCode(code: string): Promise<Country | null> {
    return this.findOne({
      where: { code },
    });
  }

  /**
   * Search countries by name pattern
   */
  async searchByName(pattern: string): Promise<Country[]> {
    return this.createQueryBuilder('country')
      .where('country.name ILIKE :pattern', {
        pattern: `%${escapeLike(pattern)}%`,
      })
      .andWhere('country.isActive = :isActive', { isActive: true })
      .orderBy('country.name', 'ASC')
      .getMany();
  }
}
