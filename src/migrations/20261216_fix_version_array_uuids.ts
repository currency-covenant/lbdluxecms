import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Repair: Payload stores versioned array rows with a serial surrogate `id`
 * plus a `_uuid` varchar carrying the logical row id (idToUUID under
 * disableUnique for version tables). The hand-written 20261212_beats_store
 * gave `_beats_v_version_licenses` a varchar PK and no `_uuid`, so any draft
 * read of a beat blew up with "column _beats_v_version_licenses._uuid does
 * not exist".
 *
 * Same latent defect exists in older hand-written migrations — this repair
 * also fixes `_digital_products_v_version_gallery` and
 * `_fitness_products_v_version_gallery` (both tables are empty of version
 * rows that depend on identity; drop/recreate keeps FKs and indexes exactly
 * as Payload generates them).
 *
 * Safe to run on databases where 20261212 was fixed in place: all statements
 * are IF (NOT) EXISTS-guarded recreates to the canonical shape.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "_beats_v_version_licenses" CASCADE;
    CREATE TABLE "_beats_v_version_licenses" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "type" "enum__beats_v_version_licenses_type",
      "label" varchar,
      "price" numeric,
      "currency" "enum__beats_v_version_licenses_currency" DEFAULT 'USD',
      "includes" varchar,
      "usage_limits" varchar,
      "polar_product_id" varchar,
      "polar_checkout_link" varchar,
      "active" boolean DEFAULT true,
      "_uuid" varchar
    );
    ALTER TABLE "_beats_v_version_licenses" ADD CONSTRAINT "_beats_v_version_licenses_parent_id__beats_v_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."_beats_v"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX IF NOT EXISTS "_beats_v_version_licenses_order_idx" ON "_beats_v_version_licenses" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_beats_v_version_licenses_parent_id_idx" ON "_beats_v_version_licenses" USING btree ("_parent_id");

    DROP TABLE IF EXISTS "_digital_products_v_version_gallery" CASCADE;
    CREATE TABLE "_digital_products_v_version_gallery" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "image_id" integer,
      "_uuid" varchar
    );
    ALTER TABLE "_digital_products_v_version_gallery" ADD CONSTRAINT "_digital_products_v_version_gallery_parent_id__digital_products_v_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."_digital_products_v"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_digital_products_v_version_gallery" ADD CONSTRAINT "_digital_products_v_version_gallery_image_id_media_id_fk"
      FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    CREATE INDEX IF NOT EXISTS "_digital_products_v_version_gallery_order_idx" ON "_digital_products_v_version_gallery" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_digital_products_v_version_gallery_parent_id_idx" ON "_digital_products_v_version_gallery" USING btree ("_parent_id");

    DROP TABLE IF EXISTS "_fitness_products_v_version_gallery" CASCADE;
    CREATE TABLE "_fitness_products_v_version_gallery" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "image_id" integer,
      "_uuid" varchar
    );
    ALTER TABLE "_fitness_products_v_version_gallery" ADD CONSTRAINT "_fitness_products_v_version_gallery_parent_id__fitness_products_v_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."_fitness_products_v"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_fitness_products_v_version_gallery" ADD CONSTRAINT "_fitness_products_v_version_gallery_image_id_media_id_fk"
      FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    CREATE INDEX IF NOT EXISTS "_fitness_products_v_version_gallery_order_idx" ON "_fitness_products_v_version_gallery" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_fitness_products_v_version_gallery_parent_id_idx" ON "_fitness_products_v_version_gallery" USING btree ("_parent_id");
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // The repaired shape is the canonical one; rolling back would just
  // reintroduce a broken schema. Drop the tables so the previous migration's
  // create statements remain the fallback on re-up.
  await db.execute(sql`
    DROP TABLE IF EXISTS "_beats_v_version_licenses" CASCADE;
    DROP TABLE IF EXISTS "_digital_products_v_version_gallery" CASCADE;
    DROP TABLE IF EXISTS "_fitness_products_v_version_gallery" CASCADE;
  `)
}
