import { Injectable, NotFoundException } from '@nestjs/common';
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

@Injectable()
export class SongsService {
  constructor(
    @InjectRepository(Song)
    private readonly songsRepository: Repository<Song>,
  ) {}

  async create(createSongDto: CreateSongDto): Promise<Song> {
    const { bandId, albumIds, ...fields } = createSongDto;
    const manager = this.songsRepository.manager;
    const band = await findRelatedOrFail(manager, Band, bandId, 'Band');
    const albums = albumIds
      ? await findManyRelatedOrFail(manager, Album, albumIds, 'Albums')
      : [];

    const song = this.songsRepository.create({
      ...fields,
      band,
      albums,
    } as any);
    return this.songsRepository.save(song as unknown as Song);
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
    const song = await this.songsRepository.findOne({ where: { id } });
    if (!song) {
      throw new NotFoundException('Song not found');
    }

    const { bandId, albumIds, ...fields } = updateSongDto;
    const manager = this.songsRepository.manager;
    Object.assign(song, definedOnly(fields));
    if (bandId !== undefined) {
      song.band = await findRelatedOrFail(manager, Band, bandId, 'Band');
    }
    if (albumIds !== undefined) {
      // save() (not update()) so the song_albums join table is rewritten
      song.albums = await findManyRelatedOrFail(
        manager,
        Album,
        albumIds,
        'Albums',
      );
    }

    await this.songsRepository.save(song);
    return this.findOne(id);
  }

  async remove(id: number): Promise<UpdateResult> {
    return idempotentSoftDelete(this.songsRepository, id);
  }
}
