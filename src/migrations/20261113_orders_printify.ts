import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "orders" ADD COLUMN "printify_order_id" varchar;
    CREATE INDEX "orders_printify_order_id_idx" ON "orders" USING btree ("printify_order_id");
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "orders_printify_order_id_idx";
    ALTER TABLE "orders" DROP COLUMN IF EXISTS "printify_order_id";
  `)
}
