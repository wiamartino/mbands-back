import { Test, TestingModule } from '@nestjs/testing';
import { EventsService } from './events.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Event } from './entities/event.entity';
import { Band } from '../bands/entities/band.entity';
import { Country } from '../countries/entities/country.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';

describe('EventsService', () => {
  let service: EventsService;

  const mockRepository = {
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
    manager: { findOne: jest.fn(), find: jest.fn() },
  };

  afterEach(() => jest.clearAllMocks());

  // Transactions run on the same mocked manager and repository
  beforeEach(() => {
    Object.assign(mockRepository.manager, {
      transaction: (work: (m: unknown) => unknown) =>
        work(mockRepository.manager),
      getRepository: () => mockRepository,
    });
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        {
          provide: getRepositoryToken(Event),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create and save an event', async () => {
      const createEventDto: CreateEventDto = {
        title: 'Test Event',
        description: 'Test Description',
        date: '2023-06-15T20:00:00.000Z',
        bandId: 1,
      };
      const mockEvent = { id: 1, ...createEventDto };
      const band = { id: 1 };

      mockRepository.manager.findOne.mockResolvedValue(band);
      mockRepository.create.mockReturnValue(mockEvent);
      mockRepository.save.mockResolvedValue(mockEvent);

      const result = await service.create(createEventDto);

      expect(mockRepository.manager.findOne).toHaveBeenCalledWith(Band, {
        where: { id: 1 },
        lock: { mode: 'pessimistic_read' },
      });
      expect(mockRepository.create).toHaveBeenCalledWith({
        title: 'Test Event',
        description: 'Test Description',
        date: new Date('2023-06-15T20:00:00.000Z'),
        band,
      });
      expect(mockRepository.save).toHaveBeenCalledWith(mockEvent);
      expect(result).toEqual(mockEvent);
    });

    it('should resolve optional countryId', async () => {
      const country = { id: 5, isActive: true };
      mockRepository.manager.findOne
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce(country);
      mockRepository.create.mockReturnValue({});
      mockRepository.save.mockResolvedValue({});

      await service.create({
        title: 'T',
        description: 'D',
        date: '2023-06-15',
        bandId: 1,
        countryId: 5,
      });

      expect(mockRepository.manager.findOne).toHaveBeenLastCalledWith(Country, {
        where: { id: 5 },
        lock: { mode: 'pessimistic_read' },
      });
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ country }),
      );
    });

    it('should refuse an inactive country', async () => {
      mockRepository.manager.findOne
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({ id: 5, isActive: false });
      await expect(
        service.create({
          title: 'T',
          description: 'D',
          date: '2023-06-15',
          bandId: 1,
          countryId: 5,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockRepository.save).not.toHaveBeenCalled();
    });

    it('should create an event without a country for countryId null', async () => {
      mockRepository.manager.findOne.mockResolvedValueOnce({ id: 1 });
      mockRepository.create.mockReturnValue({});
      mockRepository.save.mockResolvedValue({});

      await service.create({
        title: 'T',
        description: 'D',
        date: '2023-06-15',
        bandId: 1,
        countryId: null,
      });

      expect(mockRepository.manager.findOne).toHaveBeenCalledTimes(1);
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ country: null }),
      );
    });

    it('should throw NotFoundException for unknown band', async () => {
      mockRepository.manager.findOne.mockResolvedValue(null);
      await expect(
        service.create({
          title: 'T',
          description: 'D',
          date: '2023-06-15',
          bandId: 999,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all events with band relations', async () => {
      const mockEvents = [
        { id: 1, title: 'Event 1' },
        { id: 2, title: 'Event 2' },
      ];
      mockRepository.find.mockResolvedValue(mockEvents);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(mockRepository.find).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        order: { createdAt: 'ASC', id: 'ASC' },
        relations: { band: true, country: true },
      });
      expect(result).toEqual(mockEvents);
    });
  });

  describe('findOne', () => {
    it('should return a single event with band relations', async () => {
      const mockEvent = { id: 1, title: 'Event 1' };
      mockRepository.findOne.mockResolvedValue(mockEvent);

      const result = await service.findOne(1);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: { band: true, country: true },
      });
      expect(result).toEqual(mockEvent);
    });

    it('should throw NotFoundException when missing', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update an event', async () => {
      const updateEventDto: UpdateEventDto = { title: 'Updated Event' };
      const mockEvent = { id: 1, version: 1, title: 'Event' };
      const updateResult = { affected: 1 };

      mockRepository.findOne.mockResolvedValueOnce(mockEvent);
      mockRepository.update.mockResolvedValue(updateResult);
      mockRepository.findOne.mockResolvedValueOnce({
        ...mockEvent,
        title: 'Updated Event',
      });

      const result = await service.update(1, updateEventDto);

      expect(mockRepository.update).toHaveBeenCalledWith(
        { id: 1, version: 1 },
        updateEventDto,
      );
      expect(result).toEqual({ ...mockEvent, title: 'Updated Event' });
    });
  });

  describe('remove', () => {
    it('should soft delete an event idempotently with version check', async () => {
      mockRepository.findOne.mockResolvedValueOnce({
        id: 1,
        version: 1,
        deletedAt: null,
      });
      mockRepository.update.mockResolvedValue({ affected: 1 });

      await service.remove(1);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        withDeleted: true,
        select: ['id', 'deletedAt', 'version'],
      });
      expect(mockRepository.update).toHaveBeenCalledWith(
        { id: 1, deletedAt: expect.any(Object), version: 1 },
        { deletedAt: expect.any(Date) },
      );
    });
  });
});
