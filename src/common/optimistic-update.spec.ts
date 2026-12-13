import { ConflictException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { optimisticUpdate } from './optimistic-update';

describe('optimisticUpdate with a client version', () => {
  const repo = {
    findOne: jest.fn(),
    update: jest.fn(),
  } as unknown as jest.Mocked<Repository<{ id: number; version: number }>>;

  beforeEach(() => {
    jest.clearAllMocks();
    repo.findOne.mockResolvedValue({ id: 1, version: 4 });
    repo.update.mockResolvedValue({ affected: 1 } as any);
  });

  it('updates when the client sent the current version', async () => {
    await optimisticUpdate(repo, 1, { name: 'x' }, 'Band', 4);
    expect(repo.update).toHaveBeenCalledWith(
      { id: 1, version: 4 },
      {
        name: 'x',
      },
    );
  });

  it('rejects a stale version without writing', async () => {
    await expect(
      optimisticUpdate(repo, 1, { name: 'x' }, 'Band', 3),
    ).rejects.toThrow(ConflictException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('rejects a stale version even when nothing else changes', async () => {
    await expect(optimisticUpdate(repo, 1, {}, 'Band', 3)).rejects.toThrow(
      ConflictException,
    );
  });

  it('still updates without a version (read-write window only)', async () => {
    await optimisticUpdate(repo, 1, { name: 'x' }, 'Band');
    expect(repo.update).toHaveBeenCalled();
  });
});
