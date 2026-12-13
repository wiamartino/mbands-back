import { ConflictException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';

type VersionedEntity = { id: number; version: number };

/**
 * Updates a versioned row only if nobody changed it since it was read.
 * - 404 if the row does not exist
 * - 409 if `expectedVersion` (the version the client last read) is given
 *   and no longer current, or the row changed between our read and write
 * - 409 if a unique value clashes
 *
 * Without `expectedVersion` only the short read-write window is protected,
 * so clients should send the version they read.
 */
export async function optimisticUpdate<T extends VersionedEntity>(
  repo: Repository<T>,
  id: number,
  changes: Record<string, unknown>,
  label: string,
  expectedVersion?: number,
): Promise<void> {
  const current = await repo.findOne({ where: { id } as any });
  if (!current) {
    throw new NotFoundException(`${label} not found`);
  }

  if (expectedVersion !== undefined && expectedVersion !== current.version) {
    throw new ConflictException(
      `${label} was modified by another user (version ${current.version}, you sent ${expectedVersion}). Please refresh and try again.`,
    );
  }

  // Nothing to change: avoid an UPDATE with an empty SET clause
  if (Object.keys(changes).length === 0) {
    return;
  }

  let affected: number | undefined;
  try {
    const result = await repo.update(
      { id, version: current.version } as any,
      changes as any,
    );
    affected = result.affected;
  } catch (error: any) {
    if (error?.code === '23505') {
      throw new ConflictException(`${label} with these values already exists`);
    }
    throw error;
  }

  if (affected === 0) {
    throw new ConflictException(
      `${label} was modified by another user. Please refresh and try again.`,
    );
  }
}

/** Drops keys whose value is undefined so they are not written as NULL. */
export function definedOnly<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}
