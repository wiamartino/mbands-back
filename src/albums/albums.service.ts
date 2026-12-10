import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateAlbumDto } from './dto/create-album.dto';
import { UpdateAlbumDto } from './dto/update-album.dto';
import { Album } from './entities/album.entity';
import { Band } from '../bands/entities/band.entity';
import { Repository, UpdateResult } from 'typeorm';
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
    const band = await findRelatedOrFail(
      this.albumsRepository.manager,
      Band,
      bandId,
      'Band',
    );
    const album = this.albumsRepository.create({ ...fields, band } as any);
    return this.albumsRepository.save(album as unknown as Album);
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
    const { skip, take } = buildPaginationParams(pagination);
    return this.albumsRepository.find({
      where: { band: { id: bandId } },
      order: { releaseDate: 'ASC', id: 'ASC' },
      skip,
      take,
    });
  }

  async update(id: number, updateAlbumDto: UpdateAlbumDto): Promise<Album> {
    const { bandId, ...fields } = updateAlbumDto;
    const changes: Record<string, unknown> = definedOnly(fields);
    if (bandId !== undefined) {
      changes.band = await findRelatedOrFail(
        this.albumsRepository.manager,
        Band,
        bandId,
        'Band',
      );
    }

    await optimisticUpdate(this.albumsRepository, id, changes, 'Album');
    return this.findOne(id);
  }

  async remove(id: number): Promise<UpdateResult> {
    return idempotentSoftDelete(this.albumsRepository, id);
  }
}
