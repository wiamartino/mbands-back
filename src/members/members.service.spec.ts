import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Band } from '../bands/entities/band.entity';
import { getRepositoryToken } from '@nestjs/typeorm';

import { MembersService } from './members.service';
import { Member } from './entities/member.entity';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';

describe('MembersService', () => {
  let service: MembersService;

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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MembersService,
        {
          provide: getRepositoryToken(Member),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<MembersService>(MembersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a new member', async () => {
      const createMemberDto: CreateMemberDto = {
        name: 'John Doe',
        instrument: 'Guitar',
        bandId: 1,
      };
      const band = { id: 1 };
      const built = { name: 'John Doe', instrument: 'Guitar', band };
      const savedMember = { id: 1, ...built };

      mockRepository.manager.findOne.mockResolvedValue(band);
      mockRepository.create.mockReturnValue(built);
      mockRepository.save.mockResolvedValue(savedMember);

      const result = await service.create(createMemberDto);

      expect(mockRepository.manager.findOne).toHaveBeenCalledWith(Band, {
        where: { id: 1 },
      });
      expect(mockRepository.create).toHaveBeenCalledWith(built);
      expect(mockRepository.save).toHaveBeenCalledWith(built);
      expect(result).toEqual(savedMember);
    });

    it('should throw NotFoundException for unknown band', async () => {
      mockRepository.manager.findOne.mockResolvedValue(null);
      await expect(
        service.create({ name: 'X', instrument: 'Bass', bandId: 999 }),
      ).rejects.toThrow(NotFoundException);
      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return all members with relations', async () => {
      const members = [
        { id: 1, name: 'John Doe' },
        { id: 2, name: 'Jane Doe' },
      ];
      mockRepository.find.mockResolvedValue(members);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(mockRepository.find).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        order: { createdAt: 'ASC', id: 'ASC' },
        relations: { band: true },
      });
      expect(result).toEqual(members);
    });
  });

  describe('findOne', () => {
    it('should return a member by id with relations', async () => {
      const member = { id: 1, name: 'John Doe' };
      mockRepository.findOne.mockResolvedValue(member);

      const result = await service.findOne(1);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: { band: { country: true } },
      });
      expect(result).toEqual(member);
    });

    it('should throw NotFoundException when missing', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a member and return the updated member', async () => {
      const updateMemberDto: UpdateMemberDto = { name: 'Updated Name' };
      const updatedMember = { id: 1, name: 'Updated Name' };

      mockRepository.update.mockResolvedValue({ affected: 1 });
      mockRepository.findOne.mockResolvedValue(updatedMember);

      const result = await service.update(1, updateMemberDto);

      expect(mockRepository.update).toHaveBeenCalledWith(1, updateMemberDto);
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: { band: { country: true } },
      });
      expect(result).toEqual(updatedMember);
    });

    it('should throw NotFoundException and not write when missing', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      await expect(service.update(1, { name: 'x' })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it('should resolve bandId into the band relation', async () => {
      const band = { id: 2 };
      mockRepository.findOne.mockResolvedValue({ id: 1 });
      mockRepository.manager.findOne.mockResolvedValue(band);

      await service.update(1, { bandId: 2 });

      expect(mockRepository.update).toHaveBeenCalledWith(1, { band });
    });
  });

  describe('remove', () => {
    it('should soft delete a member idempotently with version check', async () => {
      const updateResult = { affected: 1, raw: [], generatedMaps: [] };
      mockRepository.findOne.mockResolvedValueOnce({
        id: 1,
        version: 1,
        deletedAt: null,
      });
      mockRepository.update.mockResolvedValue(updateResult);

      const result = await service.remove(1);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        withDeleted: true,
        select: ['id', 'deletedAt', 'version'],
      });
      expect(mockRepository.update).toHaveBeenCalledWith(
        { id: 1, deletedAt: expect.any(Object), version: 1 },
        { deletedAt: expect.any(Date) },
      );
      expect(result).toEqual(updateResult);
    });
  });
});
