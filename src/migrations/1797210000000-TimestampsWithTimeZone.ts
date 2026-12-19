import { MigrationInterface, QueryRunner } from 'typeorm';

/** Every timestamp column, as [table, column] */
const COLUMNS: [table: string, column: string][] = [
  ['album', 'createdAt'],
  ['album', 'updatedAt'],
  ['album', 'deletedAt'],
  ['band', 'createdAt'],
  ['band', 'updatedAt'],
  ['band', 'deletedAt'],
  ['country', 'createdAt'],
  ['country', 'updatedAt'],
  ['country', 'deletedAt'],
  ['event', 'date'],
  ['event', 'createdAt'],
  ['event', 'updatedAt'],
  ['event', 'deletedAt'],
  ['member', 'createdAt'],
  ['member', 'updatedAt'],
  ['member', 'deletedAt'],
  ['refresh_session', 'createdAt'],
  ['refresh_session', 'expiresAt'],
  ['refresh_session', 'lastUsedAt'],
  ['role', 'createdAt'],
  ['role', 'updatedAt'],
  ['role', 'deletedAt'],
  ['song', 'createdAt'],
  ['song', 'updatedAt'],
  ['song', 'deletedAt'],
  ['user', 'createdAt'],
  ['user', 'updatedAt'],
  ['user', 'deletedAt'],
  ['user', 'lastLoginAt'],
];

/**
 * Timestamps become "timestamp with time zone". Without a zone, Node read
 * them as the server's local time, so on a server not running in UTC every
 * date and time the API returned was off by the UTC offset.
 *
 * Existing values are read as UTC, the zone the app and database run in
 * the Docker setup. Values written by a server running in another zone
 * (e.g. `npm run start:dev` on a machine outside UTC) were stored in that
 * zone and move by its offset once.
 *
 * Reverting converts back to "without time zone", in UTC.
 */
export class TimestampsWithTimeZone1797210000000 implements MigrationInterface {
  name = 'TimestampsWithTimeZone1797210000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column] of COLUMNS) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE TIMESTAMP WITH TIME ZONE USING "${column}" AT TIME ZONE 'UTC'`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column] of COLUMNS) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE TIMESTAMP WITHOUT TIME ZONE USING "${column}" AT TIME ZONE 'UTC'`,
      );
    }
  }
}
