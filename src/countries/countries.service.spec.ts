import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { CountriesService } from './countries.service';
import { Band } from '../bands/entities/band.entity';
import { Event } from '../events/entities/event.entity';
import { Country } from './entities/country.entity';
import { NotFoundException } from '@nestjs/common';
import { CountriesRepository } from './countries.repository';
import { ILike } from 'typeorm';

describe('CountriesService', () => {
  let service: CountriesService;

  const mockCountriesRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneWithRelations: jest.fn(),
    findAllActive: jest.fn(),
    findByName: jest.fn(),
    findByCode: jest.fn(),
    searchByName: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    softDelete: jest.fn(),
    createQueryBuilder: jest.fn(),
    manager: { count: jest.fn(), findOne: jest.fn() },
  };

  // Transactions run on the same mocked manager and repository
  beforeEach(() => {
    Object.assign(mockCountriesRepository.manager, {
      transaction: (work: (m: unknown) => unknown) =>
        work(mockCountriesRepository.manager),
      getRepository: () => mockCountriesRepository,
    });
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CountriesService,
        {
          provide: CountriesRepository,
          useValue: mockCountriesRepository,
        },
      ],
    }).compile();

    service = module.get<CountriesService>(CountriesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create and return a country', async () => {
      const createCountryDto = {
        name: 'Argentina',
        code: 'ARG',
        alpha2Code: 'AR',
        numericCode: 32,
        region: 'Americas',
        subregion: 'South America',
      };
      const country = { id: 1, ...createCountryDto };

      mockCountriesRepository.create.mockReturnValue(country as Country);
      mockCountriesRepository.save.mockResolvedValue(country as Country);

      expect(await service.create(createCountryDto)).toEqual(country);
      expect(mockCountriesRepository.create).toHaveBeenCalledWith(
        createCountryDto,
      );
      expect(mockCountriesRepository.save).toHaveBeenCalledWith(country);
    });
  });

  describe('findOne', () => {
    it('should return a country when found', async () => {
      const country = { id: 1, name: 'Argentina', isActive: true };
      mockCountriesRepository.findOneWithRelations.mockResolvedValue(
        country as Country,
      );

      expect(await service.findOne(1)).toEqual(country);
      expect(mockCountriesRepository.findOneWithRelations).toHaveBeenCalledWith(
        1,
      );
    });

    it('should throw NotFoundException when country not found', async () => {
      mockCountriesRepository.findOneWithRelations.mockResolvedValue(null);

      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOne (inactive)', () => {
    it('returns an inactive country, so it can be reactivated', async () => {
      const country = { id: 1, name: 'Argentina', isActive: false };
      mockCountriesRepository.findOneWithRelations.mockResolvedValue(
        country as Country,
      );
      await expect(service.findOne(1)).resolves.toEqual(country);
    });
  });

  describe('softRemove', () => {
    it('writes only the flag, never the loaded bands and events', async () => {
      mockCountriesRepository.save.mockClear();
      mockCountriesRepository.findOneWithRelations.mockResolvedValue({
        id: 1,
        bands: [],
        events: [],
      });
      await service.softRemove(1);
      expect(mockCountriesRepository.update).toHaveBeenCalledWith(1, {
        isActive: false,
      });
      expect(mockCountriesRepository.save).not.toHaveBeenCalled();
      mockCountriesRepository.update.mockClear();
    });
  });

  describe('findByRegion', () => {
    it('matches the region case-insensitively', async () => {
      mockCountriesRepository.find.mockResolvedValue([]);
      await service.findByRegion('europe');
      expect(mockCountriesRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { region: ILike('europe'), isActive: true },
        }),
      );
    });
  });

  describe('remove', () => {
    it('refuses a country still used by bands or events', async () => {
      mockCountriesRepository.manager.count
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(1);

      await expect(service.remove(5)).rejects.toThrow(
        new ConflictException(
          'Country is still used by 2 band(s) and 1 event(s)',
        ),
      );
      expect(mockCountriesRepository.manager.count).toHaveBeenCalledWith(Band, {
        where: { country: { id: 5 } },
      });
      expect(mockCountriesRepository.manager.count).toHaveBeenCalledWith(
        Event,
        { where: { country: { id: 5 } } },
      );
      expect(mockCountriesRepository.update).not.toHaveBeenCalled();
    });

    it('soft-deletes a country nothing uses', async () => {
      mockCountriesRepository.manager.count.mockResolvedValue(0);
      mockCountriesRepository.findOne.mockResolvedValue({
        id: 5,
        deletedAt: null,
      });
      mockCountriesRepository.update.mockResolvedValue({ affected: 1 });

      await expect(service.remove(5)).resolves.toEqual({ affected: 1 });
      expect(mockCountriesRepository.update).toHaveBeenCalledWith(
        expect.objectContaining({ id: 5 }),
        { deletedAt: expect.any(Date) },
      );
    });
  });
});
