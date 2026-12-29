import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateSongDto } from './dto/create-song.dto';
import { UpdateSongDto } from './dto/update-song.dto';
import { Song } from './entities/song.entity';
import { Band } from '../bands/entities/band.entity';
import { Album } from '../albums/entities/album.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, UpdateResult } from 'typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { buildPaginationParams } from '../common/pagination';
import { idempotentSoftDelete } from '../common/soft-delete';
import { findRelatedOrFail, findManyRelatedOrFail } from '../common/relations';
import { definedOnly } from '../common/optimistic-update';

/** A song can only be on albums of its own band. */
function assertAlbumsOfBand(albums: Album[], band: Band): void {
  const foreign = albums.filter((album) => album.band?.id !== band.id);
  if (foreign.length > 0) {
    throw new BadRequestException(
      `Albums ${foreign.map((a) => a.id).join(', ')} do not belong to band ${band.id}`,
    );
  }
}

@Injectable()
export class SongsService {
  constructor(
    @InjectRepository(Song)
    private readonly songsRepository: Repository<Song>,
  ) {}

  async create(createSongDto: CreateSongDto): Promise<Song> {
    const { bandId, albumIds, ...fields } = createSongDto;
    return this.songsRepository.manager.transaction(async (manager) => {
      const band = await findRelatedOrFail(manager, Band, bandId, 'Band', {
        lock: true,
      });
      const albums = albumIds
        ? await findManyRelatedOrFail(manager, Album, albumIds, 'Albums', {
            relations: { band: true },
            lock: true,
          })
        : [];
      assertAlbumsOfBand(albums, band);

      const songs = manager.getRepository(Song);
      const song = songs.create({
        ...fields,
        band,
        albums,
      } as any);
      return songs.save(song as unknown as Song);
    });
  }

  async findAll(pagination?: PaginationQueryDto): Promise<Song[]> {
    const { skip, take } = buildPaginationParams(pagination);

    return this.songsRepository.find({
      skip,
      take,
      order: { createdAt: 'ASC', id: 'ASC' },
      relations: { band: true },
    });
  }

  async findOne(id: number): Promise<Song> {
    const song = await this.songsRepository.findOne({
      where: { id },
      relations: {
        band: { country: true },
        albums: true,
      },
      relationLoadStrategy: 'query',
    });
    if (!song) {
      throw new NotFoundException('Song not found');
    }
    return song;
  }

  async update(id: number, updateSongDto: UpdateSongDto): Promise<Song> {
    await this.songsRepository.manager.transaction(async (manager) => {
      const { bandId, albumIds, ...fields } = updateSongDto;
      const songs = manager.getRepository(Song);
      // Lock in the order band, albums, song, as deleting a band does
      const band =
        bandId !== undefined
          ? await findRelatedOrFail(manager, Band, bandId, 'Band', {
              lock: true,
            })
          : undefined;
      const albums =
        albumIds !== undefined
          ? await findManyRelatedOrFail(manager, Album, albumIds, 'Albums', {
              relations: { band: true },
              lock: true,
            })
          : undefined;
      // Locked, because save() writes back everything loaded here and would
      // undo a change made in between
      const song = await songs.findOne({
        where: { id },
        relations: { band: true, albums: { band: true } },
        relationLoadStrategy: 'query',
        lock: { mode: 'pessimistic_write' },
      });
      if (!song) {
        throw new NotFoundException('Song not found');
      }

      Object.assign(song, definedOnly(fields));
      if (band) {
        song.band = band;
      }
      if (albums) {
        // save() (not update()) so the song_albums join table is rewritten
        song.albums = albums;
      } else if (band && song.albums?.length) {
        // The albums stay, so they must not change band meanwhile
        song.albums = await findManyRelatedOrFail(
          manager,
          Album,
          song.albums.map((album) => album.id),
          'Albums',
          { relations: { band: true }, lock: true },
        );
      }
      // Checks the albums the song will have, also when only the band changes
      if (bandId !== undefined || albumIds !== undefined) {
        assertAlbumsOfBand(song.albums ?? [], song.band);
      }

      await songs.save(song);
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<UpdateResult> {
    return idempotentSoftDelete(this.songsRepository, id);
  }
}
