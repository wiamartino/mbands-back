import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';

/** Largest value of a PostgreSQL `int` column, which IDs and counts use */
export const INT_MAX = 2_147_483_647;

/**
 * Parses a path ID: a whole number from 1 to INT_MAX. Anything else is a
 * 400 naming the parameter, instead of a database "out of range" error.
 */
@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const name = metadata.data ?? 'id';
    const id = /^\d+$/.test(value) ? Number(value) : NaN;
    if (!Number.isSafeInteger(id) || id < 1 || id > INT_MAX) {
      throw new BadRequestException(
        `${name} must be a whole number from 1 to ${INT_MAX}`,
      );
    }
    return id;
  }
}
