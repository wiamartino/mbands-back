import { Repository, DataSource, FindOptionsRelations, ILike } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { Band } from './entities/band.entity';
import { escapeLike } from '../common/relations';

/**
 * Lists only load the band's country. Collections (members, albums, songs,
 * events) are loaded by the detail endpoint, so a page of bands is one small
 * query instead of a join across every child table.
 */
const LIST_RELATIONS: FindOptionsRelations<Band> = { country: true };

const DETAIL_RELATIONS: FindOptionsRelations<Band> = {
  country: true,
  members: true,
  albums: { songs: true },
  events: true,
  songs: true,
};

@Injectable()
export class BandsRepository extends Repository<Band> {
  constructor(private dataSource: DataSource) {
    super(Band, dataSource.createEntityManager());
  }

  /**
   * Find bands by name pattern (case-insensitive, wildcards escaped)
   */
  async findByNamePattern(
    pattern: string,
    skip = 0,
    take = 10,
  ): Promise<Band[]> {
    return this.createQueryBuilder('band')
      .leftJoinAndSelect('band.country', 'country')
      .where('band.name ILIKE :pattern', {
        pattern: `%${escapeLike(pattern)}%`,
      })
      .orderBy('band.name', 'ASC')
      .addOrderBy('band.id', 'ASC')
      .skip(skip)
      .take(take)
      .getMany();
  }

  /**
   * Find bands by first letter (case-insensitive)
   */
  async findByFirstLetter(
    letter: string,
    skip = 0,
    take = 10,
  ): Promise<Band[]> {
    return this.createQueryBuilder('band')
      .leftJoinAndSelect('band.country', 'country')
      .where('band.name ILIKE :letter', {
        letter: `${escapeLike(letter)}%`,
      })
      .orderBy('band.name', 'ASC')
      .addOrderBy('band.id', 'ASC')
      .skip(skip)
      .take(take)
      .getMany();
  }

  async findByGenre(genre: string, skip = 0, take = 10): Promise<Band[]> {
    return this.find({
      // Case-insensitive exact match, like the name search
      where: { genre: ILike(escapeLike(genre)) },
      relations: LIST_RELATIONS,
      order: { name: 'ASC', id: 'ASC' },
      skip,
      take,
    });
  }

  async findByYear(year: number, skip = 0, take = 10): Promise<Band[]> {
    return this.find({
      where: { yearFormed: year },
      relations: LIST_RELATIONS,
      order: { name: 'ASC', id: 'ASC' },
      skip,
      take,
    });
  }

  async findByCountry(
    countryName: string,
    skip = 0,
    take = 10,
  ): Promise<Band[]> {
    return this.find({
      where: { country: { name: ILike(escapeLike(countryName)) } },
      relations: LIST_RELATIONS,
      order: { name: 'ASC', id: 'ASC' },
      skip,
      take,
    });
  }

  /**
   * Find one band with all relations. Collections are fetched with separate
   * queries to avoid a members x albums x songs x events row explosion.
   */
  async findOneWithRelations(id: number): Promise<Band | null> {
    return this.findOne({
      where: { id },
      relations: DETAIL_RELATIONS,
      relationLoadStrategy: 'query',
    });
  }

  /**
   * Paginated list with the lightweight relation set
   */
  async findAllWithRelations(skip: number, take: number): Promise<Band[]> {
    return this.find({
      skip,
      take,
      order: { createdAt: 'ASC', id: 'ASC' },
      relations: LIST_RELATIONS,
    });
  }
}
