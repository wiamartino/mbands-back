import { Repository, DataSource } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { Band } from '../bands/entities/band.entity';
import { Event } from '../events/entities/event.entity';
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
   * Find one country with its bands and events. Active or not: lists and
   * search hide inactive countries, lookups don't.
   *
   * The collections are loaded by foreign key, not as relations: TypeORM
   * takes time quadratic in their size to attach them (seconds for a few
   * thousand events).
   */
  async findOneWithRelations(id: number): Promise<Country | null> {
    const country = await this.findOne({ where: { id } });
    if (!country) {
      return null;
    }
    const where = { country: { id } };
    const order = { id: 'ASC' } as const;
    [country.bands, country.events] = await Promise.all([
      this.manager.find(Band, { where, order }),
      this.manager.find(Event, { where, order, relations: { band: true } }),
    ]);
    return country;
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
