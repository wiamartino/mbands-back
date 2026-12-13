import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Deleting a band now also deletes its members, albums, songs and events.
 * This applies that to bands deleted before: their children still showed up
 * in lists with `band: null`. Each child gets its band's deletion time.
 *
 * Data only; reverting leaves the rows deleted (it can't tell them apart
 * from rows deleted on purpose).
 */
export class SoftDeleteOrphansOfDeletedBands1797190000001 implements MigrationInterface {
  name = 'SoftDeleteOrphansOfDeletedBands1797190000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['member', 'album', 'song', 'event']) {
      await queryRunner.query(`
        UPDATE "${table}" child
        SET "deletedAt" = band."deletedAt"
        FROM "band" band
        WHERE child."band_id" = band."id"
          AND band."deletedAt" IS NOT NULL
          AND child."deletedAt" IS NULL`);
    }
  }

  public async down(): Promise<void> {
    // Intentionally empty: see the class comment
  }
}
