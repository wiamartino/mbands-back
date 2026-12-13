import { NotFoundException } from '@nestjs/common';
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
export async function findRelatedOrFail<T extends ObjectLiteral>(
  manager: EntityManager,
  entity: EntityTarget<T>,
  id: number,
  label: string,
): Promise<T> {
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
