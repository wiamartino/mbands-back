import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { findManyRelatedOrFail, findRelatedOrFail } from './relations';

class Thing {}

describe('relation lookups refuse a missing ID', () => {
  const manager = {
    findOne: jest.fn(),
    find: jest.fn(),
  } as unknown as EntityManager;

  it.each([null, undefined, 1.5])(
    'findRelatedOrFail(%p) is a 400, without querying',
    async (id) => {
      await expect(
        findRelatedOrFail(manager, Thing, id as unknown as number, 'Band'),
      ).rejects.toThrow(new BadRequestException('Band ID is required'));
      expect(manager.findOne).not.toHaveBeenCalled();
    },
  );

  it('findManyRelatedOrFail refuses a null in the list', async () => {
    await expect(
      findManyRelatedOrFail(
        manager,
        Thing,
        [1, null as unknown as number],
        'Albums',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(manager.find).not.toHaveBeenCalled();
  });
});
