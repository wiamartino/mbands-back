import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Replaces the single refresh token per user with one session per device,
 * and the timestamp cutoff with an exact session counter.
 *
 * - Creates refresh_session (one row per logged-in device).
 * - Copies each user's current refresh token into it, so existing logins
 *   keep working.
 * - Adds user.sessionVersion; access tokens carry it and stop working when
 *   it moves on (logout, password change, deactivation).
 * - Drops user.refreshTokenHash, refreshTokenExpiresAt and tokensValidAfter.
 *
 * Reverting keeps each user's most recent session only.
 */
export class RefreshSessions1797180000001 implements MigrationInterface {
  name = 'RefreshSessions1797180000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "refresh_session" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "tokenHash" character varying(64) NOT NULL, "expiresAt" TIMESTAMP NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "lastUsedAt" TIMESTAMP, CONSTRAINT "PK_5d0d8c21064803b5b2baaa50cbb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_refresh_session_user" ON "refresh_session" ("user_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_refresh_session_token_hash" ON "refresh_session" ("tokenHash") `,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_session" ADD CONSTRAINT "FK_684b73eb2dd26a45b1fdc0ca178" FOREIGN KEY ("user_id") REFERENCES "user"("userId") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Only SHA-256 hex digests (64 chars); older bcrypt values can't be
    // looked up by hash and those users simply log in again
    await queryRunner.query(`
      INSERT INTO "refresh_session" ("user_id", "tokenHash", "expiresAt")
      SELECT "userId", "refreshTokenHash",
             COALESCE("refreshTokenExpiresAt", now() + interval '7 days')
      FROM "user"
      WHERE "refreshTokenHash" ~ '^[0-9a-f]{64}$'
        AND "isActive"
        AND "deletedAt" IS NULL
        AND ("refreshTokenExpiresAt" IS NULL OR "refreshTokenExpiresAt" > now())`);

    await queryRunner.query(
      `ALTER TABLE "user" ADD "sessionVersion" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "refreshTokenHash"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "refreshTokenExpiresAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN IF EXISTS "tokensValidAfter"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ADD "tokensValidAfter" TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "refreshTokenExpiresAt" TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "refreshTokenHash" character varying(500)`,
    );
    await queryRunner.query(`
      UPDATE "user" u
      SET "refreshTokenHash" = s."tokenHash",
          "refreshTokenExpiresAt" = s."expiresAt"
      FROM (
        SELECT DISTINCT ON ("user_id") "user_id", "tokenHash", "expiresAt"
        FROM "refresh_session"
        ORDER BY "user_id", "createdAt" DESC, "id" DESC
      ) s
      WHERE s."user_id" = u."userId"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "sessionVersion"`);

    await queryRunner.query(
      `ALTER TABLE "refresh_session" DROP CONSTRAINT "FK_684b73eb2dd26a45b1fdc0ca178"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_refresh_session_token_hash"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_session_user"`);
    await queryRunner.query(`DROP TABLE "refresh_session"`);
  }
}
