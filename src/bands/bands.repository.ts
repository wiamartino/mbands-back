import { Repository, DataSource, FindOptionsRelations, ILike } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { Album } from '../albums/entities/album.entity';
import { Event } from '../events/entities/event.entity';
import { Member } from '../members/entities/member.entity';
import { Song } from '../songs/entities/song.entity';
import { Band } from './entities/band.entity';
import { escapeLike } from '../common/relations';

/**
 * Lists only load the band's country. Collections (members, albums, songs,
 * events) are loaded by the detail endpoint, so a page of bands is one small
 * query instead of a join across every child table.
 */
const LIST_RELATIONS: FindOptionsRelations<Band> = { country: true };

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
   * Find one band with its country, members, albums (with songs), songs and
   * events. The collections are loaded by foreign key, not as relations:
   * joining them all multiplies the rows, and TypeORM's separate-query
   * loading takes time quadratic in their size (seconds for a few thousand
   * events).
   */
  async findOneWithRelations(id: number): Promise<Band | null> {
    const band = await this.findOne({
      where: { id },
      relations: { country: true },
    });
    if (!band) {
      return null;
    }
    const where = { band: { id } };
    const order = { id: 'ASC' } as const;
    [band.members, band.albums, band.songs, band.events] = await Promise.all([
      this.manager.find(Member, { where, order }),
      this.manager.find(Album, {
        where,
        order: { id: 'ASC', songs: { id: 'ASC' } },
        relations: { songs: true },
      }),
      this.manager.find(Song, { where, order }),
      this.manager.find(Event, { where, order }),
    ]);
    return band;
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
