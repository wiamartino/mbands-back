import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SongsService } from './songs.service';
import { Song } from './entities/song.entity';
import { In, Repository } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Band } from '../bands/entities/band.entity';
import { Album } from '../albums/entities/album.entity';
import { CreateSongDto } from './dto/create-song.dto';
import { UpdateSongDto } from './dto/update-song.dto';

describe('SongsService', () => {
  let service: SongsService;
  let repository: jest.Mocked<Repository<Song>>;
  let manager: { findOne: jest.Mock; find: jest.Mock };

  beforeEach(async () => {
    const mockRepository = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      softDelete: jest.fn(),
      manager: { findOne: jest.fn(), find: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SongsService,
        {
          provide: getRepositoryToken(Song),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<SongsService>(SongsService);
    repository = module.get<Repository<Song>>(
      getRepositoryToken(Song),
    ) as jest.Mocked<Repository<Song>>;
    manager = repository.manager as any;
    // Transactions run on the same mocked manager and repository
    Object.assign(manager, {
      transaction: (work: (m: unknown) => unknown) => work(manager),
      getRepository: () => repository,
    });
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a song', async () => {
    const dto: CreateSongDto = { title: 'Test Title', bandId: 1 };
    const songEntity = {
      id: 1,
      title: dto.title,
      duration: null,
      trackNumber: null,
      lyrics: null,
      videoUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      band: null,
      albums: [],
    } as Song;
    const band = { id: 1 };
    manager.findOne.mockResolvedValue(band);
    repository.create.mockReturnValue(songEntity);
    repository.save.mockResolvedValue(songEntity);

    const result = await service.create(dto);
    expect(manager.findOne).toHaveBeenCalledWith(Band, {
      where: { id: 1 },
      lock: { mode: 'pessimistic_read' },
    });
    expect(repository.create).toHaveBeenCalledWith({
      title: 'Test Title',
      band,
      albums: [],
    });
    expect(repository.save).toHaveBeenCalledWith(songEntity);
    expect(result).toEqual(songEntity);
  });

  it('should resolve albumIds into albums on create', async () => {
    const albums = [
      { id: 3, band: { id: 1 } },
      { id: 4, band: { id: 1 } },
    ];
    manager.findOne.mockResolvedValue({ id: 1 });
    manager.find.mockResolvedValue(albums);
    repository.create.mockReturnValue({} as Song);
    repository.save.mockResolvedValue({} as Song);

    await service.create({ title: 'T', bandId: 1, albumIds: [3, 4, 4] });

    expect(manager.find).toHaveBeenCalledWith(Album, {
      where: { id: In([3, 4]) },
      relations: { band: true },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_read' },
      relationLoadStrategy: 'query',
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ albums }),
    );
  });

  it('should throw NotFoundException naming missing albums', async () => {
    manager.findOne.mockResolvedValue({ id: 1 });
    manager.find.mockResolvedValue([{ id: 3 }]);

    await expect(
      service.create({ title: 'T', bandId: 1, albumIds: [3, 9] }),
    ).rejects.toThrow('Albums not found: 9');
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException for unknown band', async () => {
    manager.findOne.mockResolvedValue(null);
    await expect(service.create({ title: 'T', bandId: 9 })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should find all songs', async () => {
    const songs = [
      {
        id: 1,
        title: 'Song 1',
        createdAt: new Date(),
        updatedAt: new Date(),
        band: null,
        albums: [],
      } as Song,
      {
        id: 2,
        title: 'Song 2',
        createdAt: new Date(),
        updatedAt: new Date(),
        band: null,
        albums: [],
      } as Song,
    ];
    repository.find.mockResolvedValue(songs);

    const result = await service.findAll({ page: 1, limit: 10 });
    expect(repository.find).toHaveBeenCalledWith({
      skip: 0,
      take: 10,
      order: { createdAt: 'ASC', id: 'ASC' },
      relations: { band: true },
    });
    expect(result).toEqual(songs);
  });

  it('should find a song by id', async () => {
    const song = {
      id: 1,
      title: 'Test Song',
      createdAt: new Date(),
      updatedAt: new Date(),
      band: null,
      albums: [],
    } as Song;
    repository.findOne.mockResolvedValue(song);

    const result = await service.findOne(1);
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 1 },
      relations: {
        band: { country: true },
        albums: true,
      },
      relationLoadStrategy: 'query',
    });
    expect(result).toEqual(song);
  });

  it('should throw NotFoundException when song is missing', async () => {
    repository.findOne.mockResolvedValue(null);
    await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
  });

  it('should update a song and return it', async () => {
    const dto: UpdateSongDto = { title: 'Updated Title' };
    const existing = { id: 1, title: 'Old' } as Song;
    const updated = { id: 1, title: 'Updated Title' } as Song;
    repository.findOne
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(updated);
    repository.save.mockResolvedValue(updated);

    const result = await service.update(1, dto);
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1, title: 'Updated Title' }),
    );
    expect(result).toEqual(updated);
  });

  it('should replace albums when albumIds is given on update', async () => {
    const albums = [{ id: 5, band: { id: 1 } }];
    repository.findOne
      .mockResolvedValueOnce({
        id: 1,
        band: { id: 1 },
        albums: [{ id: 2, band: { id: 1 } }],
      } as any)
      .mockResolvedValueOnce({ id: 1 } as Song);
    manager.find.mockResolvedValue(albums);

    await service.update(1, { albumIds: [5] });

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ albums }),
    );
  });

  it('should reject albums of another band on create', async () => {
    manager.findOne.mockResolvedValue({ id: 1 });
    manager.find.mockResolvedValue([{ id: 3, band: { id: 2 } }]);

    await expect(
      service.create({ title: 'T', bandId: 1, albumIds: [3] }),
    ).rejects.toThrow(
      new BadRequestException('Albums 3 do not belong to band 1'),
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should reject moving a song to another band while keeping its albums', async () => {
    repository.findOne.mockResolvedValueOnce({
      id: 1,
      band: { id: 1 },
      albums: [{ id: 2, band: { id: 1 } }],
    } as any);
    manager.findOne.mockResolvedValue({ id: 7 });
    manager.find.mockResolvedValue([{ id: 2, band: { id: 1 } }]);

    await expect(service.update(1, { bandId: 7 })).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should allow moving a song with albums of the new band', async () => {
    repository.findOne
      .mockResolvedValueOnce({
        id: 1,
        band: { id: 1 },
        albums: [{ id: 2, band: { id: 1 } }],
      } as any)
      .mockResolvedValueOnce({ id: 1 } as Song);
    manager.findOne.mockResolvedValue({ id: 7 });
    manager.find.mockResolvedValue([{ id: 9, band: { id: 7 } }]);

    await service.update(1, { bandId: 7, albumIds: [9] });
    expect(repository.save).toHaveBeenCalled();
  });

  it('should throw NotFoundException when updating a missing song', async () => {
    repository.findOne.mockResolvedValue(null);
    await expect(service.update(1, { title: 'x' })).rejects.toThrow(
      NotFoundException,
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('should soft delete a song idempotently', async () => {
    repository.findOne.mockResolvedValueOnce({
      id: 1,
      deletedAt: null,
    } as any);
    repository.update.mockResolvedValue({
      affected: 1,
      raw: [],
      generatedMaps: [],
    });

    await service.remove(1);
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 1 },
      withDeleted: true,
      // No version column on this entity, so none is selected
      select: ['id', 'deletedAt'],
    });
    expect(repository.update).toHaveBeenCalledWith(
      { id: 1, deletedAt: expect.any(Object) },
      { deletedAt: expect.any(Date) },
    );
  });
});
