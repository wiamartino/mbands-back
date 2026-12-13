import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Usernames and emails become case-insensitive: existing values are trimmed
 * and lower-cased, and CHECK constraints keep them that way, so the existing
 * unique constraints also reject "Alice" next to "alice".
 *
 * Stops, changing nothing, if two accounts differ only by case or spaces;
 * the error lists them. Rename or remove one of each pair, then run again.
 * Reverting drops the constraints; the values stay in lower case.
 */
export class CaseInsensitiveUsers1797190000000 implements MigrationInterface {
  name = 'CaseInsensitiveUsers1797190000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const column of ['username', 'email']) {
      const clashes: { value: string; accounts: string }[] =
        await queryRunner.query(`
          SELECT lower(trim("${column}")) AS value,
                 string_agg("${column}", ', ' ORDER BY "userId") AS accounts
          FROM "user"
          GROUP BY lower(trim("${column}"))
          HAVING count(*) > 1`);
      if (clashes.length > 0) {
        const list = clashes
          .map((c) => `${c.value} (${c.accounts})`)
          .join('; ');
        throw new Error(
          `Cannot make ${column}s case-insensitive: these accounts differ only by case or spaces: ${list}. Rename or remove one of each, then run the migration again.`,
        );
      }
    }

    await queryRunner.query(`
      UPDATE "user"
      SET "username" = lower(trim("username")), "email" = lower(trim("email"))
      WHERE "username" <> lower(trim("username"))
         OR "email" <> lower(trim("email"))`);

    await queryRunner.query(
      `ALTER TABLE "user" ADD CONSTRAINT "CHK_user_email_lower" CHECK ("email" = lower("email"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD CONSTRAINT "CHK_user_username_lower" CHECK ("username" = lower("username"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" DROP CONSTRAINT "CHK_user_username_lower"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP CONSTRAINT "CHK_user_email_lower"`,
    );
  }
}
