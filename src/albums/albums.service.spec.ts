import { ConflictException } from '@nestjs/common';
import { Not } from 'typeorm';
import { Song } from '../songs/entities/song.entity';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Band } from '../bands/entities/band.entity';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AlbumsService } from './albums.service';
import { Album } from './entities/album.entity';

const mockAlbumsRepository = {
  // Like the real entity: it has a @VersionColumn
  metadata: { versionColumn: { propertyName: 'version' } },
  create: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  softDelete: jest.fn(),
  findOneWithRelations: jest.fn(),
  manager: { findOne: jest.fn(), find: jest.fn(), count: jest.fn() },
};

describe('AlbumsService', () => {
  let service: AlbumsService;

  // Transactions run on the same mocked manager and repository
  beforeEach(() => {
    Object.assign(mockAlbumsRepository.manager, {
      transaction: (work: (m: unknown) => unknown) =>
        work(mockAlbumsRepository.manager),
      getRepository: () => mockAlbumsRepository,
    });
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlbumsService,
        {
          provide: getRepositoryToken(Album),
          useValue: mockAlbumsRepository,
        },
      ],
    }).compile();

    service = module.get<AlbumsService>(AlbumsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  afterEach(() => jest.clearAllMocks());

  it('create() should resolve bandId to a band and save', async () => {
    const band = { id: 7 };
    mockAlbumsRepository.manager.findOne.mockResolvedValue(band);
    mockAlbumsRepository.create.mockReturnValue({ id: 1 });
    mockAlbumsRepository.save.mockResolvedValue({ id: 1 });

    const result = await service.create({
      name: 'Test Album',
      bandId: 7,
    } as any);
    expect(mockAlbumsRepository.manager.findOne).toHaveBeenCalledWith(Band, {
      where: { id: 7 },
      lock: { mode: 'pessimistic_read' },
    });
    expect(mockAlbumsRepository.create).toHaveBeenCalledWith({
      name: 'Test Album',
      band,
    });
    expect(mockAlbumsRepository.save).toHaveBeenCalledWith({ id: 1 });
    expect(result.id).toBe(1);
  });

  it('create() should throw NotFoundException for unknown band', async () => {
    mockAlbumsRepository.manager.findOne.mockResolvedValue(null);

    await expect(
      service.create({ name: 'X', bandId: 999 } as any),
    ).rejects.toThrow(NotFoundException);
    expect(mockAlbumsRepository.save).not.toHaveBeenCalled();
  });

  it('findAll() should call repository find with stable ordering', async () => {
    mockAlbumsRepository.find.mockResolvedValue([]);
    const result = await service.findAll({ page: 1, limit: 10 });
    expect(mockAlbumsRepository.find).toHaveBeenCalledWith({
      skip: 0,
      take: 10,
      order: { createdAt: 'ASC', id: 'ASC' },
      relations: { band: true },
    });
    expect(result).toEqual([]);
  });

  it('findOne() should call repository findOne', async () => {
    mockAlbumsRepository.findOne.mockResolvedValue({ id: 1 });
    const result = await service.findOne(1);
    expect(mockAlbumsRepository.findOne).toHaveBeenCalledWith({
      where: { id: 1 },
      relations: {
        band: { country: true },
        songs: true,
      },
      relationLoadStrategy: 'query',
    });
    expect(result.id).toBe(1);
  });

  it('findOne() should throw NotFoundException when missing', async () => {
    mockAlbumsRepository.findOne.mockResolvedValue(null);
    await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
  });

  it('update() should throw NotFoundException when missing', async () => {
    mockAlbumsRepository.findOne.mockResolvedValueOnce(null);
    await expect(service.update(1, { name: 'x' } as any)).rejects.toThrow(
      NotFoundException,
    );
    expect(mockAlbumsRepository.update).not.toHaveBeenCalled();
  });

  it('update() should call repository update', async () => {
    const mockAlbum = { id: 1, version: 1 };
    mockAlbumsRepository.findOne.mockResolvedValueOnce(mockAlbum);
    mockAlbumsRepository.update.mockResolvedValue({ affected: 1 });
    mockAlbumsRepository.findOne.mockResolvedValueOnce({
      ...mockAlbum,
      title: 'Updated',
    });
    const result = await service.update(1, { title: 'Updated' } as any);
    expect(mockAlbumsRepository.update).toHaveBeenCalledWith(
      { id: 1, version: 1 },
      { title: 'Updated' },
    );
    expect(result).toEqual({ ...mockAlbum, title: 'Updated' });
  });

  it('remove() should soft delete idempotently with version check', async () => {
    mockAlbumsRepository.findOne.mockResolvedValueOnce({
      id: 1,
      version: 1,
      deletedAt: null,
    });
    mockAlbumsRepository.update.mockResolvedValue({ affected: 1 });
    await service.remove(1);
    expect(mockAlbumsRepository.findOne).toHaveBeenCalledWith({
      where: { id: 1 },
      withDeleted: true,
      select: ['id', 'deletedAt', 'version'],
    });
    expect(mockAlbumsRepository.update).toHaveBeenCalledWith(
      { id: 1, deletedAt: expect.any(Object), version: 1 },
      { deletedAt: expect.any(Date) },
    );
  });

  describe('findByBandId', () => {
    it('pages the albums of an existing band', async () => {
      mockAlbumsRepository.manager.findOne.mockResolvedValue({ id: 5 });
      mockAlbumsRepository.find.mockResolvedValue([]);
      await service.findByBandId(5, { page: 3, limit: 20 });
      expect(mockAlbumsRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 40, take: 20 }),
      );
    });

    it('returns 404 for a band that does not exist', async () => {
      mockAlbumsRepository.manager.findOne.mockResolvedValue(null);
      await expect(service.findByBandId(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('changing the band', () => {
    it('is refused while the album has songs of its current band', async () => {
      mockAlbumsRepository.manager.findOne.mockResolvedValue({ id: 7 });
      mockAlbumsRepository.manager.count.mockResolvedValue(2);

      await expect(service.update(1, { bandId: 7 })).rejects.toThrow(
        ConflictException,
      );
      expect(mockAlbumsRepository.manager.count).toHaveBeenCalledWith(Song, {
        where: { albums: { id: 1 }, band: { id: Not(7) } },
      });
      expect(mockAlbumsRepository.update).not.toHaveBeenCalled();
    });
  });
});
