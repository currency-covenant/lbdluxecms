import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE "merch_settings" (
      "id" serial PRIMARY KEY NOT NULL,
      "last_midnight_sync" timestamp(3) with time zone,
      "updated_at" timestamp(3) with time zone,
      "created_at" timestamp(3) with time zone
    );

    CREATE TABLE "merch_settings_drop_times" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "at" timestamp(3) with time zone NOT NULL,
      "synced" boolean DEFAULT false
    );

    ALTER TABLE "merch_settings_drop_times" ADD CONSTRAINT "merch_settings_drop_times_parent_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."merch_settings"("id") ON DELETE cascade ON UPDATE no action;

    CREATE INDEX "merch_settings_drop_times_order_idx" ON "merch_settings_drop_times" USING btree ("_order");
    CREATE INDEX "merch_settings_drop_times_parent_id_idx" ON "merch_settings_drop_times" USING btree ("_parent_id");
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE "merch_settings_drop_times" CASCADE;
    DROP TABLE "merch_settings" CASCADE;
  `)
}
