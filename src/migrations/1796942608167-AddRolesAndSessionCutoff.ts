import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * - Adds user.tokensValidAfter, used to end sessions on logout, password
 *   change and deactivation.
 * - Creates the viewer, editor and admin roles.
 * - Renames the roles created by the old seed script ("Admin" -> admin,
 *   "User" -> viewer) so seeded accounts keep a matching role.
 * - Gives existing users without any role the viewer role.
 */
export class AddRolesAndSessionCutoff1796942608167 implements MigrationInterface {
  name = 'AddRolesAndSessionCutoff1796942608167';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "tokensValidAfter" TIMESTAMP`,
    );

    await queryRunner.query(`
      UPDATE "role" SET "name" = 'admin'
      WHERE "name" = 'Admin'
        AND NOT EXISTS (SELECT 1 FROM "role" WHERE "name" = 'admin')`);
    await queryRunner.query(`
      UPDATE "role" SET "name" = 'viewer'
      WHERE "name" = 'User'
        AND NOT EXISTS (SELECT 1 FROM "role" WHERE "name" = 'viewer')`);

    await queryRunner.query(`
      INSERT INTO "role" ("name", "description") VALUES
        ('viewer', 'Read access to all resources'),
        ('editor', 'Viewer, plus create and update bands, albums, songs, members and events'),
        ('admin', 'Editor, plus delete resources, manage countries and manage users')
      ON CONFLICT ("name") DO UPDATE
        SET "description" = EXCLUDED."description", "deletedAt" = NULL`);

    await queryRunner.query(`
      INSERT INTO "user_roles_role" ("userUserId", "roleId")
      SELECT u."userId", r."id"
      FROM "user" u
      CROSS JOIN "role" r
      WHERE r."name" = 'viewer'
        AND NOT EXISTS (
          SELECT 1 FROM "user_roles_role" ur WHERE ur."userUserId" = u."userId"
        )`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Roles and role assignments are data and are kept on purpose
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN IF EXISTS "tokensValidAfter"`,
    );
  }
}
