import { MigrationInterface, QueryRunner } from 'typeorm';

/** Required name/title columns; the API now trims these on input */
const TRIMMED_COLUMNS: [table: string, column: string][] = [
  ['band', 'name'],
  ['country', 'name'],
  ['album', 'name'],
  ['song', 'title'],
  ['member', 'name'],
  ['event', 'title'],
];

/** Unique among rows that are not deleted, ignoring case */
const CASE_INSENSITIVE_UNIQUE: [table: string, index: string][] = [
  ['band', 'UQ_band_name_not_deleted'],
  ['country', 'UQ_country_name_not_deleted'],
];

/**
 * Band and country names become unique regardless of case, so "Metallica"
 * and "METALLICA" can't both exist. Surrounding spaces are trimmed from
 * existing names and titles, matching what the API now does on input.
 *
 * Stops, changing nothing, if two live bands or countries have names that
 * differ only by case or spaces; the error lists them. Rename or delete one
 * of each, then run again.
 * Reverting restores case-sensitive uniqueness; names stay trimmed.
 */
export class CaseInsensitiveNames1797200000000 implements MigrationInterface {
  name = 'CaseInsensitiveNames1797200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table] of CASE_INSENSITIVE_UNIQUE) {
      const clashes: { value: string; names: string }[] =
        await queryRunner.query(`
          SELECT lower(btrim("name")) AS value,
                 string_agg('"' || "name" || '" (id ' || "id" || ')', ', ' ORDER BY "id") AS names
          FROM "${table}"
          WHERE "deletedAt" IS NULL
          GROUP BY lower(btrim("name"))
          HAVING count(*) > 1`);
      if (clashes.length > 0) {
        const list = clashes.map((c) => c.names).join('; ');
        throw new Error(
          `Cannot make ${table} names case-insensitive: these differ only by case or spaces: ${list}. Rename or delete one of each, then run the migration again.`,
        );
      }
    }

    // Dropped before trimming: a trimmed name could briefly equal another
    // row's under the old case-sensitive index
    for (const [, index] of CASE_INSENSITIVE_UNIQUE) {
      await queryRunner.query(`DROP INDEX "public"."${index}"`);
    }
    for (const [table, column] of TRIMMED_COLUMNS) {
      await queryRunner.query(
        `UPDATE "${table}" SET "${column}" = btrim("${column}") WHERE "${column}" <> btrim("${column}")`,
      );
    }
    for (const [table, index] of CASE_INSENSITIVE_UNIQUE) {
      await queryRunner.query(
        `CREATE UNIQUE INDEX "${index}" ON "${table}" (lower("name")) WHERE "deletedAt" IS NULL`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table, index] of CASE_INSENSITIVE_UNIQUE) {
      await queryRunner.query(`DROP INDEX "public"."${index}"`);
      await queryRunner.query(
        `CREATE UNIQUE INDEX "${index}" ON "${table}" ("name") WHERE "deletedAt" IS NULL`,
      );
    }
  }
}
