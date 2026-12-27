import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  EntityManager,
  EntityTarget,
  FindOptionsRelations,
  In,
  ObjectLiteral,
} from 'typeorm';

/**
 * Loads a related entity by id (e.g. the Band behind a `bandId` in a DTO)
 * and throws 404 instead of letting the insert fail on a NOT NULL / FK error.
 */
/** Refuses a missing ID before it reaches a query (see findRelatedOrFail) */
export function assertId(id: unknown, label: string): asserts id is number {
  if (typeof id !== 'number' || !Number.isInteger(id)) {
    throw new BadRequestException(`${label} ID is required`);
  }
}

export async function findRelatedOrFail<T extends ObjectLiteral>(
  manager: EntityManager,
  entity: EntityTarget<T>,
  id: number,
  label: string,
): Promise<T> {
  // TypeORM drops a `where` condition that is null or undefined, so
  // findOne would return an arbitrary row instead of nothing
  assertId(id, label);
  const found = await manager.findOne(entity, { where: { id } as any });
  if (!found) {
    throw new NotFoundException(`${label} with ID ${id} not found`);
  }
  return found;
}

/**
 * Loads several related entities by id and throws 404 naming the missing ids.
 */
export async function findManyRelatedOrFail<T extends ObjectLiteral>(
  manager: EntityManager,
  entity: EntityTarget<T>,
  ids: number[],
  label: string,
  relations?: FindOptionsRelations<T>,
): Promise<T[]> {
  ids.forEach((id) => assertId(id, label));
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    return [];
  }
  const found = await manager.find(entity, {
    where: { id: In(unique) } as any,
    ...(relations ? { relations } : {}),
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
