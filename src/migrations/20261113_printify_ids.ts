import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "products" ADD COLUMN "printify_product_id" varchar;
    ALTER TABLE "_products_v" ADD COLUMN "version_printify_product_id" varchar;
    CREATE UNIQUE INDEX "products_printify_product_id_idx" ON "products" USING btree ("printify_product_id");

    ALTER TABLE "variants" ADD COLUMN "printify_variant_id" numeric;
    ALTER TABLE "_variants_v" ADD COLUMN "version_printify_variant_id" numeric;
    CREATE UNIQUE INDEX "variants_printify_variant_id_idx" ON "variants" USING btree ("printify_variant_id");
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "variants_printify_variant_id_idx";
    ALTER TABLE "_variants_v" DROP COLUMN IF EXISTS "version_printify_variant_id";
    ALTER TABLE "variants" DROP COLUMN IF EXISTS "printify_variant_id";

    DROP INDEX IF EXISTS "products_printify_product_id_idx";
    ALTER TABLE "_products_v" DROP COLUMN IF EXISTS "version_printify_product_id";
    ALTER TABLE "products" DROP COLUMN IF EXISTS "printify_product_id";
  `)
}
