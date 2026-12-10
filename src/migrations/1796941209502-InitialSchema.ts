import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Baseline schema generated from the current entities.
 *
 * Replaces the earlier migrations, which could not build a database: they
 * altered tables no migration created and used `ADD CONSTRAINT IF NOT EXISTS`,
 * which PostgreSQL does not support. Databases created earlier through
 * schema sync already have these tables, so this migration skips itself
 * there and is only recorded as run.
 */
export class InitialSchema1796941209502 implements MigrationInterface {
  name = 'InitialSchema1796941209502';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('band')) {
      return;
    }
    await queryRunner.query(
      `CREATE TABLE "song" ("id" SERIAL NOT NULL, "title" character varying(255) NOT NULL, "duration" integer, "trackNumber" integer, "lyrics" text, "videoUrl" character varying(500), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "band_id" integer NOT NULL, CONSTRAINT "PK_baaa977f861cce6ff954ccee285" PRIMARY KEY ("id")); COMMENT ON COLUMN "song"."duration" IS 'Duration in seconds'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_75669bae45c450fe7d011fad22" ON "song" ("title") `,
    );
    await queryRunner.query(
      `CREATE TABLE "album" ("id" SERIAL NOT NULL, "version" integer NOT NULL, "name" character varying(255) NOT NULL, "releaseDate" date, "genre" character varying(100), "label" character varying(255), "producer" character varying(255), "website" character varying(500), "description" text, "coverImageUrl" character varying(500), "totalTracks" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "band_id" integer NOT NULL, CONSTRAINT "PK_58e0b4b8a31bb897e6959fe3206" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a52946a49701324fd80663137d" ON "album" ("genre") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fdeaec5fc3d308ce21cb244174" ON "album" ("releaseDate") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."member_instrument_enum" AS ENUM('Guitar', 'Bass', 'Drums', 'Keyboard', 'Vocals', 'Other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "member" ("id" SERIAL NOT NULL, "name" character varying(255) NOT NULL, "instrument" "public"."member_instrument_enum" NOT NULL, "joinDate" date, "leaveDate" date, "isActive" boolean NOT NULL DEFAULT true, "biography" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "band_id" integer NOT NULL, CONSTRAINT "PK_97cbbe986ce9d14ca5894fdc072" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "country" ("id" SERIAL NOT NULL, "name" character varying(100) NOT NULL, "code" character varying(3) NOT NULL, "alpha2Code" character varying(2) NOT NULL, "numericCode" integer, "region" character varying(100), "subregion" character varying(100), "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_2c5aa339240c0c3ae97fcc9dc4c" UNIQUE ("name"), CONSTRAINT "UQ_8ff4c23dc9a3f3856555bd86186" UNIQUE ("code"), CONSTRAINT "UQ_18d3fb9cc4e96cd0685eadb5a02" UNIQUE ("alpha2Code"), CONSTRAINT "PK_bf6e37c231c4f4ea56dcd887269" PRIMARY KEY ("id")); COMMENT ON COLUMN "country"."code" IS 'ISO 3166-1 alpha-3 country code'; COMMENT ON COLUMN "country"."alpha2Code" IS 'ISO 3166-1 alpha-2 country code'; COMMENT ON COLUMN "country"."numericCode" IS 'ISO 3166-1 numeric country code'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8ff4c23dc9a3f3856555bd8618" ON "country" ("code") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2c5aa339240c0c3ae97fcc9dc4" ON "country" ("name") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."event_eventtype_enum" AS ENUM('Concert', 'Festival', 'Tour', 'Recording', 'Interview', 'Other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "event" ("id" SERIAL NOT NULL, "version" integer NOT NULL, "title" character varying(255) NOT NULL, "description" text NOT NULL, "date" TIMESTAMP NOT NULL, "eventType" "public"."event_eventtype_enum" NOT NULL DEFAULT 'Concert', "venue" character varying(255), "city" character varying(100), "ticketPrice" numeric(10,2), "ticketUrl" character varying(500), "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "band_id" integer NOT NULL, "country_id" integer, CONSTRAINT "PK_30c2f3bbaf6d34a55f8ae6e4614" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f45dac179d183d94ce454efec1" ON "event" ("eventType") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_158ebc26716f3fc2042cc9dd2e" ON "event" ("date") `,
    );
    await queryRunner.query(
      `CREATE TABLE "band" ("id" SERIAL NOT NULL, "version" integer NOT NULL, "name" character varying(255) NOT NULL, "genre" character varying(100) NOT NULL, "yearFormed" integer NOT NULL, "active" boolean NOT NULL DEFAULT true, "website" character varying(500), "description" text, "imageUrl" character varying(500), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "country_id" integer NOT NULL, CONSTRAINT "UQ_5971cd5a77552fe07e869b36cd4" UNIQUE ("name"), CONSTRAINT "PK_e808d7dacf72163737ce93d7b23" PRIMARY KEY ("id")); COMMENT ON COLUMN "band"."yearFormed" IS 'Year the band was formed (must be between 1900 and current year)'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7ee4116025f81f5e1c5f4d0e5e" ON "band" ("active") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1777e7e20d485e68725cee8793" ON "band" ("yearFormed") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fcabbc1c4431beb30883586820" ON "band" ("genre") `,
    );
    await queryRunner.query(
      `CREATE TABLE "role" ("id" SERIAL NOT NULL, "name" character varying(50) NOT NULL, "description" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_ae4578dcaed5adff96595e61660" UNIQUE ("name"), CONSTRAINT "PK_b36bcfe02fc8de3c57a8b2391c2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user" ("userId" SERIAL NOT NULL, "username" character varying(50) NOT NULL, "password" character varying(255) NOT NULL, "refreshTokenHash" character varying(500), "refreshTokenExpiresAt" TIMESTAMP, "email" character varying(255) NOT NULL, "firstName" character varying(100), "lastName" character varying(100), "isActive" boolean NOT NULL DEFAULT true, "lastLoginAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_78a916df40e02a9deb1c4b75edb" UNIQUE ("username"), CONSTRAINT "UQ_e12875dfb3b1d92d7d7c5377e22" UNIQUE ("email"), CONSTRAINT "PK_d72ea127f30e21753c9e229891e" PRIMARY KEY ("userId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e12875dfb3b1d92d7d7c5377e2" ON "user" ("email") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_78a916df40e02a9deb1c4b75ed" ON "user" ("username") `,
    );
    await queryRunner.query(
      `CREATE TABLE "song_albums" ("song_id" integer NOT NULL, "album_id" integer NOT NULL, CONSTRAINT "PK_4802ba02a9433c4edfe113ad3b9" PRIMARY KEY ("song_id", "album_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e6e0b3f35aed6481e3ddcfccf4" ON "song_albums" ("song_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b33fb2133ab3f5bd493bfbb7f8" ON "song_albums" ("album_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "user_roles_role" ("userUserId" integer NOT NULL, "roleId" integer NOT NULL, CONSTRAINT "PK_b38bd5c220511055a802bbce985" PRIMARY KEY ("userUserId", "roleId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0bd606ba8531dd93b457b8486d" ON "user_roles_role" ("userUserId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4be2f7adf862634f5f803d246b" ON "user_roles_role" ("roleId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "song" ADD CONSTRAINT "FK_26da113952b87ca3d1a021ff742" FOREIGN KEY ("band_id") REFERENCES "band"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "album" ADD CONSTRAINT "FK_9570ff55e43b7cab0112370bd22" FOREIGN KEY ("band_id") REFERENCES "band"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "member" ADD CONSTRAINT "FK_abc211492efd93b6fd31e7d2ed3" FOREIGN KEY ("band_id") REFERENCES "band"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "event" ADD CONSTRAINT "FK_5ef4f911ef712015afb9f0e3f99" FOREIGN KEY ("band_id") REFERENCES "band"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "event" ADD CONSTRAINT "FK_9d3288d71ad2b95c583a8fe90e2" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "band" ADD CONSTRAINT "FK_32499df0a1ddf47c01b501c31f2" FOREIGN KEY ("country_id") REFERENCES "country"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "song_albums" ADD CONSTRAINT "FK_e6e0b3f35aed6481e3ddcfccf43" FOREIGN KEY ("song_id") REFERENCES "song"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "song_albums" ADD CONSTRAINT "FK_b33fb2133ab3f5bd493bfbb7f8b" FOREIGN KEY ("album_id") REFERENCES "album"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles_role" ADD CONSTRAINT "FK_0bd606ba8531dd93b457b8486d9" FOREIGN KEY ("userUserId") REFERENCES "user"("userId") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles_role" ADD CONSTRAINT "FK_4be2f7adf862634f5f803d246b8" FOREIGN KEY ("roleId") REFERENCES "role"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_roles_role" DROP CONSTRAINT "FK_4be2f7adf862634f5f803d246b8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_roles_role" DROP CONSTRAINT "FK_0bd606ba8531dd93b457b8486d9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "song_albums" DROP CONSTRAINT "FK_b33fb2133ab3f5bd493bfbb7f8b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "song_albums" DROP CONSTRAINT "FK_e6e0b3f35aed6481e3ddcfccf43"`,
    );
    await queryRunner.query(
      `ALTER TABLE "band" DROP CONSTRAINT "FK_32499df0a1ddf47c01b501c31f2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "event" DROP CONSTRAINT "FK_9d3288d71ad2b95c583a8fe90e2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "event" DROP CONSTRAINT "FK_5ef4f911ef712015afb9f0e3f99"`,
    );
    await queryRunner.query(
      `ALTER TABLE "member" DROP CONSTRAINT "FK_abc211492efd93b6fd31e7d2ed3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "album" DROP CONSTRAINT "FK_9570ff55e43b7cab0112370bd22"`,
    );
    await queryRunner.query(
      `ALTER TABLE "song" DROP CONSTRAINT "FK_26da113952b87ca3d1a021ff742"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4be2f7adf862634f5f803d246b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0bd606ba8531dd93b457b8486d"`,
    );
    await queryRunner.query(`DROP TABLE "user_roles_role"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b33fb2133ab3f5bd493bfbb7f8"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e6e0b3f35aed6481e3ddcfccf4"`,
    );
    await queryRunner.query(`DROP TABLE "song_albums"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_78a916df40e02a9deb1c4b75ed"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e12875dfb3b1d92d7d7c5377e2"`,
    );
    await queryRunner.query(`DROP TABLE "user"`);
    await queryRunner.query(`DROP TABLE "role"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_fcabbc1c4431beb30883586820"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1777e7e20d485e68725cee8793"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7ee4116025f81f5e1c5f4d0e5e"`,
    );
    await queryRunner.query(`DROP TABLE "band"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_158ebc26716f3fc2042cc9dd2e"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f45dac179d183d94ce454efec1"`,
    );
    await queryRunner.query(`DROP TABLE "event"`);
    await queryRunner.query(`DROP TYPE "public"."event_eventtype_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2c5aa339240c0c3ae97fcc9dc4"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_8ff4c23dc9a3f3856555bd8618"`,
    );
    await queryRunner.query(`DROP TABLE "country"`);
    await queryRunner.query(`DROP TABLE "member"`);
    await queryRunner.query(`DROP TYPE "public"."member_instrument_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_fdeaec5fc3d308ce21cb244174"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a52946a49701324fd80663137d"`,
    );
    await queryRunner.query(`DROP TABLE "album"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_75669bae45c450fe7d011fad22"`,
    );
    await queryRunner.query(`DROP TABLE "song"`);
  }
}
