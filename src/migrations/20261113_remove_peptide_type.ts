import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DELETE FROM "_fitness_products_v"
      WHERE "version_type" = 'peptide'
         OR "parent_id" IN (SELECT "id" FROM "fitness_products" WHERE "type" = 'peptide');
    DELETE FROM "fitness_products" WHERE "type" = 'peptide';

    ALTER TABLE "fitness_products" ALTER COLUMN "type" DROP DEFAULT;
    ALTER TABLE "_fitness_products_v" ALTER COLUMN "version_type" DROP DEFAULT;

    ALTER TYPE "public"."enum_fitness_products_type" RENAME TO "enum_fitness_products_type_old";
    CREATE TYPE "public"."enum_fitness_products_type" AS ENUM('program', 'supplement');
    ALTER TABLE "fitness_products" ALTER COLUMN "type" TYPE "public"."enum_fitness_products_type"
      USING "type"::text::"public"."enum_fitness_products_type";
    ALTER TABLE "fitness_products" ALTER COLUMN "type" SET DEFAULT 'program';
    DROP TYPE "public"."enum_fitness_products_type_old";

    ALTER TYPE "public"."enum__fitness_products_v_version_type" RENAME TO "enum__fitness_products_v_version_type_old";
    CREATE TYPE "public"."enum__fitness_products_v_version_type" AS ENUM('program', 'supplement');
    ALTER TABLE "_fitness_products_v" ALTER COLUMN "version_type" TYPE "public"."enum__fitness_products_v_version_type"
      USING "version_type"::text::"public"."enum__fitness_products_v_version_type";
    ALTER TABLE "_fitness_products_v" ALTER COLUMN "version_type" SET DEFAULT 'program';
    DROP TYPE "public"."enum__fitness_products_v_version_type_old";
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "fitness_products" ALTER COLUMN "type" DROP DEFAULT;
    ALTER TABLE "_fitness_products_v" ALTER COLUMN "version_type" DROP DEFAULT;

    ALTER TYPE "public"."enum_fitness_products_type" RENAME TO "enum_fitness_products_type_old";
    CREATE TYPE "public"."enum_fitness_products_type" AS ENUM('program', 'supplement', 'peptide');
    ALTER TABLE "fitness_products" ALTER COLUMN "type" TYPE "public"."enum_fitness_products_type"
      USING "type"::text::"public"."enum_fitness_products_type";
    ALTER TABLE "fitness_products" ALTER COLUMN "type" SET DEFAULT 'program';
    DROP TYPE "public"."enum_fitness_products_type_old";

    ALTER TYPE "public"."enum__fitness_products_v_version_type" RENAME TO "enum__fitness_products_v_version_type_old";
    CREATE TYPE "public"."enum__fitness_products_v_version_type" AS ENUM('program', 'supplement', 'peptide');
    ALTER TABLE "_fitness_products_v" ALTER COLUMN "version_type" TYPE "public"."enum__fitness_products_v_version_type"
      USING "version_type"::text::"public"."enum__fitness_products_v_version_type";
    ALTER TABLE "_fitness_products_v" ALTER COLUMN "version_type" SET DEFAULT 'program';
    DROP TYPE "public"."enum__fitness_products_v_version_type_old";
  `)
}
