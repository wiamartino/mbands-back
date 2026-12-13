import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Band names and country names/codes are unique only among rows that are
 * not soft-deleted, so a deleted band or country can be created again.
 *
 * Reverting fails if a name is now used by both a deleted and a live row;
 * rename or remove one of them first.
 */
export class UniqueNamesIgnoreDeleted1797180000000 implements MigrationInterface {
  name = 'UniqueNamesIgnoreDeleted1797180000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "band" DROP CONSTRAINT "UQ_5971cd5a77552fe07e869b36cd4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "country" DROP CONSTRAINT "UQ_2c5aa339240c0c3ae97fcc9dc4c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "country" DROP CONSTRAINT "UQ_8ff4c23dc9a3f3856555bd86186"`,
    );
    await queryRunner.query(
      `ALTER TABLE "country" DROP CONSTRAINT "UQ_18d3fb9cc4e96cd0685eadb5a02"`,
    );

    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_band_name_not_deleted" ON "band" ("name") WHERE "deletedAt" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_country_name_not_deleted" ON "country" ("name") WHERE "deletedAt" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_country_code_not_deleted" ON "country" ("code") WHERE "deletedAt" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_country_alpha2_not_deleted" ON "country" ("alpha2Code") WHERE "deletedAt" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."UQ_country_alpha2_not_deleted"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_country_code_not_deleted"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_country_name_not_deleted"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_band_name_not_deleted"`);

    await queryRunner.query(
      `ALTER TABLE "country" ADD CONSTRAINT "UQ_18d3fb9cc4e96cd0685eadb5a02" UNIQUE ("alpha2Code")`,
    );
    await queryRunner.query(
      `ALTER TABLE "country" ADD CONSTRAINT "UQ_8ff4c23dc9a3f3856555bd86186" UNIQUE ("code")`,
    );
    await queryRunner.query(
      `ALTER TABLE "country" ADD CONSTRAINT "UQ_2c5aa339240c0c3ae97fcc9dc4c" UNIQUE ("name")`,
    );
    await queryRunner.query(
      `ALTER TABLE "band" ADD CONSTRAINT "UQ_5971cd5a77552fe07e869b36cd4" UNIQUE ("name")`,
    );
  }
}
