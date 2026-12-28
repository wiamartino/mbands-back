import { Member } from '../members/entities/member.entity';
import { Album } from '../albums/entities/album.entity';
import { Song } from '../songs/entities/song.entity';
import { Event } from '../events/entities/event.entity';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BandsService } from './bands.service';
import { Country } from '../countries/entities/country.entity';
import { CreateBandDto } from './dto/create-band.dto';
import { UpdateBandDto } from './dto/update-band.dto';
import { BandsRepository } from './bands.repository';

describe('BandsService', () => {
  let service: BandsService;

  // Query builder used to soft-delete a band's children
  const childUpdate = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };

  const mockBandsRepository = {
    // Like the real entity: it has a @VersionColumn
    metadata: { versionColumn: { propertyName: 'version' } },
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findAllWithRelations: jest.fn(),
    findOneWithRelations: jest.fn(),
    findByNamePattern: jest.fn(),
    findByFirstLetter: jest.fn(),
    findByGenre: jest.fn(),
    findByYear: jest.fn(),
    findByCountry: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    softDelete: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      where: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
    })),
  };

  const mockCountriesRepository = {
    findOne: jest.fn(),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(),
  };

  // Transactions run on a manager backed by the mocked repositories
  beforeEach(() => {
    const manager = {
      transaction: (work: (m: unknown) => unknown) => work(manager),
      getRepository: () => mockBandsRepository,
      findOne: (entity: unknown, options: unknown) =>
        entity === Country
          ? mockCountriesRepository.findOne(options)
          : mockBandsRepository.findOne(options),
    };
    (mockBandsRepository as any).manager = manager;
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BandsService,
        {
          provide: BandsRepository,
          useValue: mockBandsRepository,
        },
        {
          provide: getRepositoryToken(Country),
          useValue: mockCountriesRepository,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<BandsService>(BandsService);
    module.get<Repository<Country>>(getRepositoryToken(Country));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a band successfully', async () => {
      const createBandDto: CreateBandDto = {
        name: 'Test Band',
        countryId: 1,
        genre: 'Rock',
        yearFormed: 2020,
      };
      const mockCountry = { id: 1, name: 'USA', isActive: true };
      const mockBand = { id: 1, ...createBandDto, country: mockCountry };

      mockCountriesRepository.findOne.mockResolvedValue(mockCountry);
      mockBandsRepository.create.mockReturnValue(mockBand);
      mockBandsRepository.save.mockResolvedValue(mockBand);

      const result = await service.create(createBandDto);

      expect(mockCountriesRepository.findOne).toHaveBeenCalledWith({
        where: { id: createBandDto.countryId },
        lock: { mode: 'pessimistic_read' },
      });
      // countryId is turned into the country relation, not stored as-is
      expect(mockBandsRepository.create).toHaveBeenCalledWith({
        name: 'Test Band',
        genre: 'Rock',
        yearFormed: 2020,
        country: mockCountry,
      });
      expect(result).toEqual(mockBand);
    });

    it('should throw NotFoundException when country not found', async () => {
      const createBandDto: CreateBandDto = {
        name: 'Test Band',
        countryId: 999,
        genre: 'Rock',
        yearFormed: 2020,
      };

      mockCountriesRepository.findOne.mockResolvedValue(null);

      await expect(service.create(createBandDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should refuse an inactive country', async () => {
      mockCountriesRepository.findOne.mockResolvedValue({
        id: 1,
        isActive: false,
      });
      await expect(
        service.create({
          name: 'Test Band',
          countryId: 1,
          genre: 'Rock',
          yearFormed: 2020,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockBandsRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return paginated bands', async () => {
      const mockBands = [
        { id: 1, name: 'Band 1' },
        { id: 2, name: 'Band 2' },
      ];
      mockBandsRepository.findAllWithRelations.mockResolvedValue(mockBands);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(mockBandsRepository.findAllWithRelations).toHaveBeenCalledWith(
        0,
        10,
      );
      expect(result).toEqual(mockBands);
    });
  });

  describe('findOne', () => {
    it('should return a band by id', async () => {
      const mockBand = { id: 1, name: 'Test Band' };
      mockBandsRepository.findOneWithRelations.mockResolvedValue(mockBand);

      const result = await service.findOne(1);

      expect(mockBandsRepository.findOneWithRelations).toHaveBeenCalledWith(1);
      expect(result).toEqual(mockBand);
    });

    it('should throw NotFoundException when missing', async () => {
      mockBandsRepository.findOneWithRelations.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should resolve countryId into the country relation', async () => {
      const mockCountry = { id: 2, name: 'UK', isActive: true };
      mockCountriesRepository.findOne.mockResolvedValue(mockCountry);
      mockBandsRepository.findOne.mockResolvedValueOnce({ id: 1, version: 3 });
      mockBandsRepository.update.mockResolvedValue({ affected: 1 });
      mockBandsRepository.findOneWithRelations.mockResolvedValue({ id: 1 });

      await service.update(1, { countryId: 2 });

      expect(mockBandsRepository.update).toHaveBeenCalledWith(
        { id: 1, version: 3 },
        { country: mockCountry },
      );
    });

    it('should refuse moving a band to an inactive country', async () => {
      mockCountriesRepository.findOne.mockResolvedValue({
        id: 2,
        isActive: false,
      });
      mockBandsRepository.findOne.mockResolvedValueOnce({
        id: 1,
        country: { id: 1 },
      });
      await expect(service.update(1, { countryId: 2 })).rejects.toThrow(
        BadRequestException,
      );
      expect(mockBandsRepository.update).not.toHaveBeenCalled();
    });

    it('should let a band keep its inactive country', async () => {
      const inactive = { id: 2, isActive: false };
      mockCountriesRepository.findOne.mockResolvedValue(inactive);
      mockBandsRepository.findOne
        .mockResolvedValueOnce({ id: 1, country: { id: 2 } })
        .mockResolvedValueOnce({ id: 1, version: 3 });
      mockBandsRepository.update.mockResolvedValue({ affected: 1 });
      mockBandsRepository.findOneWithRelations.mockResolvedValue({ id: 1 });

      await service.update(1, { countryId: 2, name: 'Renamed' });

      expect(mockBandsRepository.update).toHaveBeenCalledWith(
        { id: 1, version: 3 },
        expect.objectContaining({ country: inactive }),
      );
    });

    it('should throw NotFoundException for unknown countryId', async () => {
      mockCountriesRepository.findOne.mockResolvedValue(null);
      await expect(service.update(1, { countryId: 999 })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockBandsRepository.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when band is missing', async () => {
      mockBandsRepository.findOne.mockResolvedValueOnce(null);
      await expect(service.update(1, { name: 'x' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException on stale version', async () => {
      mockBandsRepository.findOne.mockResolvedValueOnce({ id: 1, version: 1 });
      mockBandsRepository.update.mockResolvedValue({ affected: 0 });
      await expect(service.update(1, { name: 'x' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('should update a band', async () => {
      const updateBandDto: UpdateBandDto = { name: 'Updated Band' };
      const updatedBand = { id: 1, name: 'Updated Band', version: 1 };
      const mockBand = { id: 1, name: 'Band', version: 1 };

      mockBandsRepository.findOne.mockResolvedValueOnce(mockBand);
      mockBandsRepository.update.mockResolvedValue({ affected: 1 });
      mockBandsRepository.findOneWithRelations.mockResolvedValue(updatedBand);

      const result = await service.update(1, updateBandDto);

      expect(mockBandsRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(mockBandsRepository.update).toHaveBeenCalledWith(
        { id: 1, version: 1 },
        updateBandDto,
      );
      expect(mockBandsRepository.findOneWithRelations).toHaveBeenCalledWith(1);
      expect(result).toEqual(updatedBand);
    });
  });

  describe('remove', () => {
    beforeEach(() => {
      // The transaction's manager hands back the mocked band repository
      (mockBandsRepository as any).manager = {
        transaction: jest.fn((work: (m: unknown) => unknown) =>
          work({
            getRepository: () => mockBandsRepository,
            createQueryBuilder: () => childUpdate,
          }),
        ),
      };
    });

    it('should soft delete a band idempotently with version check', async () => {
      const updateResult = { affected: 1, raw: [], generatedMaps: [] };
      mockBandsRepository.findOne.mockResolvedValueOnce({
        id: 1,
        version: 1,
        deletedAt: null,
      });
      mockBandsRepository.update.mockResolvedValue(updateResult);

      const result = await service.remove(1);

      expect(mockBandsRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        withDeleted: true,
        select: ['id', 'deletedAt', 'version'],
      });
      expect(mockBandsRepository.update).toHaveBeenCalledWith(
        { id: 1, deletedAt: expect.any(Object), version: 1 },
        { deletedAt: expect.any(Date) },
      );
      expect(result).toEqual(updateResult);
    });

    it('also soft-deletes the band members, albums, songs and events', async () => {
      mockBandsRepository.findOne.mockResolvedValueOnce({
        id: 1,
        version: 1,
        deletedAt: null,
      });
      mockBandsRepository.update.mockResolvedValue({ affected: 1 });

      await service.remove(1);

      expect(childUpdate.update.mock.calls.map(([e]) => e)).toEqual([
        Member,
        Album,
        Song,
        Event,
      ]);
      expect(childUpdate.where).toHaveBeenCalledWith(
        'band_id = :id AND "deletedAt" IS NULL',
        { id: 1 },
      );
      expect(childUpdate.execute).toHaveBeenCalledTimes(4);
    });

    it('does not touch children when the band does not exist', async () => {
      mockBandsRepository.findOne.mockResolvedValueOnce(null);

      await expect(service.remove(1)).rejects.toThrow(NotFoundException);
      expect(childUpdate.execute).not.toHaveBeenCalled();
    });
  });
});
