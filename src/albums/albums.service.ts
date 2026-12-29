import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateAlbumDto } from './dto/create-album.dto';
import { UpdateAlbumDto } from './dto/update-album.dto';
import { Album } from './entities/album.entity';
import { Band } from '../bands/entities/band.entity';
import { Not, Repository, UpdateResult } from 'typeorm';
import { Song } from '../songs/entities/song.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { buildPaginationParams } from '../common/pagination';
import { idempotentSoftDelete } from '../common/soft-delete';
import { findRelatedOrFail } from '../common/relations';
import { optimisticUpdate, definedOnly } from '../common/optimistic-update';

@Injectable()
export class AlbumsService {
  constructor(
    @InjectRepository(Album)
    private readonly albumsRepository: Repository<Album>,
  ) {}

  async create(createAlbumDto: CreateAlbumDto): Promise<Album> {
    const { bandId, ...fields } = createAlbumDto;
    return this.albumsRepository.manager.transaction(async (manager) => {
      const band = await findRelatedOrFail(manager, Band, bandId, 'Band', {
        lock: true,
      });
      const albums = manager.getRepository(Album);
      const album = albums.create({ ...fields, band } as any);
      return albums.save(album as unknown as Album);
    });
  }

  async findAll(pagination?: PaginationQueryDto): Promise<Album[]> {
    const { skip, take } = buildPaginationParams(pagination);

    return this.albumsRepository.find({
      skip,
      take,
      order: { createdAt: 'ASC', id: 'ASC' },
      relations: { band: true },
    });
  }

  async findOne(id: number): Promise<Album> {
    const album = await this.albumsRepository.findOne({
      where: { id },
      relations: {
        band: { country: true },
        songs: true,
      },
      relationLoadStrategy: 'query',
    });
    if (!album) {
      throw new NotFoundException('Album not found');
    }
    return album;
  }

  async findByBandId(
    bandId: number,
    pagination?: PaginationQueryDto,
  ): Promise<Album[]> {
    // 404 for a band that does not exist, like the other band lookups
    await findRelatedOrFail(
      this.albumsRepository.manager,
      Band,
      bandId,
      'Band',
    );
    const { skip, take } = buildPaginationParams(pagination);
    return this.albumsRepository.find({
      where: { band: { id: bandId } },
      order: { releaseDate: 'ASC', id: 'ASC' },
      skip,
      take,
    });
  }

  async update(id: number, updateAlbumDto: UpdateAlbumDto): Promise<Album> {
    const { bandId, version, ...fields } = updateAlbumDto;
    const changes: Record<string, unknown> = definedOnly(fields);
    await this.albumsRepository.manager.transaction(async (manager) => {
      if (bandId !== undefined) {
        changes.band = await findRelatedOrFail(manager, Band, bandId, 'Band', {
          lock: true,
        });
        // Songs being added to the album hold a lock on it: wait for them,
        // and make later ones wait, so the count below stays true
        await manager.findOne(Album, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        // Songs on an album must belong to the album's band
        const foreignSongs = await manager.count(Song, {
          where: { albums: { id }, band: { id: Not(bandId) } },
        });
        if (foreignSongs > 0) {
          throw new ConflictException(
            `Album has ${foreignSongs} song(s) of its current band; move or unlink them before changing the band`,
          );
        }
      }

      await optimisticUpdate(
        manager.getRepository(Album),
        id,
        changes,
        'Album',
        version,
      );
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<UpdateResult> {
    return idempotentSoftDelete(this.albumsRepository, id);
  }
}
