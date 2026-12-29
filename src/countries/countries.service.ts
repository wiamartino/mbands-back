import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateCountryDto } from './dto/create-country.dto';
import { UpdateCountryDto } from './dto/update-country.dto';
import { Country } from './entities/country.entity';
import { ILike, UpdateResult } from 'typeorm';
import { escapeLike } from '../common/relations';
import { Band } from '../bands/entities/band.entity';
import { Event } from '../events/entities/event.entity';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { buildPaginationParams } from '../common/pagination';
import { CountriesRepository } from './countries.repository';
import { idempotentSoftDelete } from '../common/soft-delete';

@Injectable()
export class CountriesService {
  constructor(private readonly countriesRepository: CountriesRepository) {}

  async create(createCountryDto: CreateCountryDto): Promise<Country> {
    const country = this.countriesRepository.create(createCountryDto);
    return this.countriesRepository.save(country);
  }

  async findAll(pagination?: PaginationQueryDto): Promise<Country[]> {
    const { skip, take } = buildPaginationParams(pagination);
    return this.countriesRepository.findAllActive(skip, take);
  }

  async findOne(id: number): Promise<Country> {
    const country = await this.countriesRepository.findOneWithRelations(id);

    if (!country) {
      throw new NotFoundException(`Country with ID ${id} not found`);
    }

    return country;
  }

  async findByCode(code: string): Promise<Country> {
    const country = await this.countriesRepository.findByCode(
      code.toUpperCase(),
    );

    if (!country) {
      throw new NotFoundException(`Country with code ${code} not found`);
    }

    return country;
  }

  async findByName(name: string): Promise<Country[]> {
    return this.countriesRepository.searchByName(name);
  }

  async findByRegion(region: string): Promise<Country[]> {
    return this.countriesRepository.find({
      // Case-insensitive, like the other searches
      where: { region: ILike(escapeLike(region)), isActive: true },
      order: { name: 'ASC' },
    });
  }

  async update(
    id: number,
    updateCountryDto: UpdateCountryDto,
  ): Promise<Country> {
    await this.findOne(id);
    await this.countriesRepository.update(id, updateCountryDto);
    return this.findOne(id);
  }

  /**
   * Soft-deletes a country that nothing uses. A country still referenced by
   * bands or events is refused (409): deleting it would leave them pointing
   * at a country the API no longer returns. Deactivate it instead, or move
   * or delete those records first.
   */
  async remove(id: number): Promise<UpdateResult> {
    return this.countriesRepository.manager.transaction(async (manager) => {
      // Waits for bands and events being added to the country, and makes
      // later ones wait, so the counts stay true until the delete commits
      await manager.findOne(Country, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      // Soft-deleted bands and events are not counted
      const where = { country: { id } };
      const bands = await manager.count(Band, { where });
      const events = await manager.count(Event, { where });
      if (bands > 0 || events > 0) {
        throw new ConflictException(
          `Country is still used by ${bands} band(s) and ${events} event(s)`,
        );
      }
      return idempotentSoftDelete(manager.getRepository(Country), id);
    });
  }

  async softRemove(id: number): Promise<Country> {
    await this.findOne(id);
    // Only the flag: saving the loaded country with its bands and events
    // would detach any that were added since it was loaded. The UPDATE also
    // waits for records being added (they hold a lock on the country)
    await this.countriesRepository.update(id, { isActive: false });
    return this.findOne(id);
  }
}
