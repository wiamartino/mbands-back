import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  EntityManager,
  EntityTarget,
  FindOptionsRelations,
  In,
  ObjectLiteral,
} from 'typeorm';

/** Refuses a missing ID before it reaches a query (see findRelatedOrFail) */
export function assertId(id: unknown, label: string): asserts id is number {
  if (typeof id !== 'number' || !Number.isInteger(id)) {
    throw new BadRequestException(`${label} ID is required`);
  }
}

/**
 * Loads a related entity by id (e.g. the Band behind a `bandId` in a DTO)
 * and throws 404 instead of letting the insert fail on a NOT NULL / FK error.
 *
 * `lock` (inside a transaction only) keeps the row from being changed or
 * soft-deleted until the transaction ends, so a record can't be attached to
 * a parent that is being deleted.
 */
export async function findRelatedOrFail<T extends ObjectLiteral>(
  manager: EntityManager,
  entity: EntityTarget<T>,
  id: number,
  label: string,
  { lock = false }: { lock?: boolean } = {},
): Promise<T> {
  // TypeORM drops a `where` condition that is null or undefined, so
  // findOne would return an arbitrary row instead of nothing
  assertId(id, label);
  const found = await manager.findOne(entity, {
    where: { id } as any,
    ...(lock ? { lock: { mode: 'pessimistic_read' as const } } : {}),
  });
  if (!found) {
    throw new NotFoundException(`${label} with ID ${id} not found`);
  }
  return found;
}

/**
 * Loads several related entities by id and throws 404 naming the missing ids.
 * `lock` works as in findRelatedOrFail.
 */
export async function findManyRelatedOrFail<T extends ObjectLiteral>(
  manager: EntityManager,
  entity: EntityTarget<T>,
  ids: number[],
  label: string,
  {
    relations,
    lock = false,
  }: { relations?: FindOptionsRelations<T>; lock?: boolean } = {},
): Promise<T[]> {
  ids.forEach((id) => assertId(id, label));
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    return [];
  }
  const found = await manager.find(entity, {
    where: { id: In(unique) } as any,
    ...(relations ? { relations } : {}),
    ...(lock
      ? {
          // Same order everywhere, so two requests can't deadlock
          order: { id: 'ASC' } as any,
          lock: { mode: 'pessimistic_read' as const },
          // PostgreSQL can't lock an outer join. Separate queries also read
          // the relations after the lock is held, so they are current
          relationLoadStrategy: 'query' as const,
        }
      : {}),
  });
  if (found.length !== unique.length) {
    const foundIds = new Set(found.map((e: any) => e.id));
    const missing = unique.filter((id) => !foundIds.has(id));
    throw new NotFoundException(`${label} not found: ${missing.join(', ')}`);
  }
  return found;
}

/** Escapes LIKE/ILIKE wildcards so user input is matched literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}
