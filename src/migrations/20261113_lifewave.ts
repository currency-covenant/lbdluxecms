import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE "lifewave_products" (
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar NOT NULL,
      "sku" varchar NOT NULL,
      "product_line" varchar,
      "cover_image_id" integer,
      "order" numeric DEFAULT 0,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE "lifewave" (
      "id" serial PRIMARY KEY NOT NULL,
      "promo_code" varchar,
      "updated_at" timestamp(3) with time zone,
      "created_at" timestamp(3) with time zone
    );

    ALTER TABLE "lifewave_products" ADD CONSTRAINT "lifewave_products_cover_image_id_media_id_fk"
      FOREIGN KEY ("cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;

    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "lifewave_products_id" integer;

    CREATE INDEX "lifewave_products_cover_image_idx" ON "lifewave_products" USING btree ("cover_image_id");
    CREATE UNIQUE INDEX "lifewave_products_sku_idx" ON "lifewave_products" USING btree ("sku");
    CREATE INDEX "lifewave_products_updated_at_idx" ON "lifewave_products" USING btree ("updated_at");
    CREATE INDEX "lifewave_products_created_at_idx" ON "lifewave_products" USING btree ("created_at");

    ALTER TABLE "payload_locked_documents_rels"
      ADD CONSTRAINT "payload_locked_documents_rels_lifewave_products_fk"
      FOREIGN KEY ("lifewave_products_id") REFERENCES "public"."lifewave_products"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX "payload_locked_documents_rels_lifewave_products_id_idx"
      ON "payload_locked_documents_rels" USING btree ("lifewave_products_id");
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_lifewave_products_fk";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_lifewave_products_id_idx";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "lifewave_products_id";
    DROP TABLE "lifewave_products" CASCADE;
    DROP TABLE "lifewave" CASCADE;
  `)
}
