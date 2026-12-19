import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ParseIdPipe } from '../common/int-range';
import { BandsController } from './bands.controller';
import { BandsService } from './bands.service';
import { CreateBandDto } from './dto/create-band.dto';
import { UpdateBandDto } from './dto/update-band.dto';

describe('BandsController', () => {
  let controller: BandsController;
  let service: BandsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BandsController],
      providers: [
        {
          provide: BandsService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findOne: jest.fn(),
            update: jest.fn(),
            remove: jest.fn(),
            searchByName: jest.fn(),
            searchByFirstLetter: jest.fn(),
            findByGenre: jest.fn(),
            findByYear: jest.fn(),
            findByCountry: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<BandsController>(BandsController);
    service = module.get<BandsService>(BandsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should call service.create and return the result', async () => {
      const dto: CreateBandDto = {
        name: 'Rata Blanca',
        genre: 'Heavy metal',
        yearFormed: 1985,
        countryId: 1,
      };
      (service.create as jest.Mock).mockResolvedValue({ id: 1, ...dto });
      expect(await controller.create(dto)).toEqual({ id: 1, ...dto });
      expect(service.create).toHaveBeenCalledWith(dto);
    });
  });

  describe('findAll', () => {
    it('should call service.findAll with default params', async () => {
      (service.findAll as jest.Mock).mockResolvedValue([]);
      expect(await controller.findAll()).toEqual([]);
      expect(service.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, limit: 10 }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a band if found', async () => {
      (service.findOne as jest.Mock).mockResolvedValue({ id: 1, name: 'Test' });
      expect(await controller.findOne(1)).toEqual({ id: 1, name: 'Test' });
      expect(service.findOne).toHaveBeenCalledWith(1);
    });

    it('should propagate NotFoundException from the service', async () => {
      (service.findOne as jest.Mock).mockRejectedValue(
        new NotFoundException('Band not found'),
      );
      await expect(controller.findOne(1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should call service.update and return the updated band', async () => {
      const dto: UpdateBandDto = { name: 'Updated' };
      (service.update as jest.Mock).mockResolvedValue({ id: 1, ...dto });
      expect(await controller.update(1, dto)).toEqual({ id: 1, ...dto });
      expect(service.update).toHaveBeenCalledWith(1, dto);
    });
  });

  describe('remove', () => {
    it('should call service.remove and return the result', async () => {
      (service.remove as jest.Mock).mockResolvedValue({ deleted: true });
      expect(await controller.remove(1)).toBeUndefined();
      expect(service.remove).toHaveBeenCalledWith(1);
    });
  });

  describe('searchByName', () => {
    it('should call service.searchByName with the provided name', async () => {
      (service.searchByName as jest.Mock).mockResolvedValue([{ id: 2 }]);
      expect(await controller.searchByName('foo')).toEqual([{ id: 2 }]);
      expect(service.searchByName).toHaveBeenCalledWith(
        'foo',
        expect.any(PaginationQueryDto),
      );
    });
  });

  describe('searchByFirstLetter', () => {
    it('should call service.searchByFirstLetter with the provided letter', async () => {
      (service.searchByFirstLetter as jest.Mock).mockResolvedValue([{ id: 3 }]);
      expect(await controller.searchByFirstLetter('b')).toEqual([{ id: 3 }]);
      expect(service.searchByFirstLetter).toHaveBeenCalledWith(
        'b',
        expect.any(PaginationQueryDto),
      );
    });

    it.each(['ab', '', ' '])(
      'should reject %j as a first letter',
      async (letter) => {
        await expect(controller.searchByFirstLetter(letter)).rejects.toThrow(
          BadRequestException,
        );
        expect(service.searchByFirstLetter).not.toHaveBeenCalled();
      },
    );

    it('should accept a single non-ASCII letter', async () => {
      (service.searchByFirstLetter as jest.Mock).mockResolvedValue([]);
      await controller.searchByFirstLetter('ü');
      expect(service.searchByFirstLetter).toHaveBeenCalled();
    });
  });

  describe('findByGenre', () => {
    it('should call service.findByGenre with the provided genre', async () => {
      (service.findByGenre as jest.Mock).mockResolvedValue([
        { id: 4, genre: 'Metal' },
      ]);
      expect(await controller.findByGenre('Metal')).toEqual([
        { id: 4, genre: 'Metal' },
      ]);
      expect(service.findByGenre).toHaveBeenCalledWith(
        'Metal',
        expect.any(PaginationQueryDto),
      );
    });
  });

  describe('findByYear', () => {
    it('should call service.findByYear with the provided year', async () => {
      (service.findByYear as jest.Mock).mockResolvedValue([
        { id: 5, yearFormed: 1985 },
      ]);
      expect(await controller.findByYear(1985)).toEqual([
        { id: 5, yearFormed: 1985 },
      ]);
      expect(service.findByYear).toHaveBeenCalledWith(
        1985,
        expect.any(PaginationQueryDto),
      );
    });

    it('should reject a non-numeric year with 400 (ParseIdPipe)', () => {
      const pipe = new ParseIdPipe();
      expect(() =>
        pipe.transform('abc', { type: 'param', data: 'year' }),
      ).toThrow(BadRequestException);
    });
  });

  describe('findByCountry', () => {
    it('should call service.findByCountry with the provided country', async () => {
      (service.findByCountry as jest.Mock).mockResolvedValue([
        { id: 6, country: 'Argentina' },
      ]);
      expect(await controller.findByCountry('Argentina')).toEqual([
        { id: 6, country: 'Argentina' },
      ]);
      expect(service.findByCountry).toHaveBeenCalledWith(
        'Argentina',
        expect.any(PaginationQueryDto),
      );
    });
  });
});
