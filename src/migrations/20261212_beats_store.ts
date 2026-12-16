import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Beats store: beats + license tiers, sample packs, tagged preview audio,
 * and the canonical license-terms global. Hand-written to match the repo's
 * recent migration style (the snapshot-based generator is wedged on stale
 * enum diffs from the removed tenants/works/social_links tables).
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_beat_audio_kind" AS ENUM('preview', 'pack-preview');
    CREATE TYPE "public"."enum_beats_status" AS ENUM('draft', 'published');
    CREATE TYPE "public"."enum_beats_musical_key" AS ENUM('C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B', 'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm');
    CREATE TYPE "public"."enum_beats_genres" AS ENUM('trap', 'drill', 'hip-hop', 'rnb', 'afrobeats', 'plugg', 'rage', 'lo-fi', 'pop', 'ambient', 'other');
    CREATE TYPE "public"."enum_beats_moods" AS ENUM('dark', 'melodic', 'energetic', 'hype', 'chill', 'dreamy', 'sad', 'aggressive', 'romantic', 'hard');
    CREATE TYPE "public"."enum_beats_licenses_type" AS ENUM('mp3-lease', 'wav-lease', 'trackout', 'unlimited', 'exclusive');
    CREATE TYPE "public"."enum_beats_licenses_currency" AS ENUM('USD', 'EUR', 'GBP');
    CREATE TYPE "public"."enum__beats_v_version_status" AS ENUM('draft', 'published');
    CREATE TYPE "public"."enum__beats_v_version_musical_key" AS ENUM('C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B', 'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm');
    CREATE TYPE "public"."enum__beats_v_version_genres" AS ENUM('trap', 'drill', 'hip-hop', 'rnb', 'afrobeats', 'plugg', 'rage', 'lo-fi', 'pop', 'ambient', 'other');
    CREATE TYPE "public"."enum__beats_v_version_moods" AS ENUM('dark', 'melodic', 'energetic', 'hype', 'chill', 'dreamy', 'sad', 'aggressive', 'romantic', 'hard');
    CREATE TYPE "public"."enum__beats_v_version_licenses_type" AS ENUM('mp3-lease', 'wav-lease', 'trackout', 'unlimited', 'exclusive');
    CREATE TYPE "public"."enum__beats_v_version_licenses_currency" AS ENUM('USD', 'EUR', 'GBP');
    CREATE TYPE "public"."enum_sample_packs_status" AS ENUM('draft', 'published');
    CREATE TYPE "public"."enum_sample_packs_currency" AS ENUM('USD', 'EUR', 'GBP');
    CREATE TYPE "public"."enum__sample_packs_v_version_status" AS ENUM('draft', 'published');
    CREATE TYPE "public"."enum__sample_packs_v_version_currency" AS ENUM('USD', 'EUR', 'GBP');
    CREATE TYPE "public"."enum_beat_licenses_tiers_type" AS ENUM('mp3-lease', 'wav-lease', 'trackout', 'unlimited', 'exclusive');

    CREATE TABLE "beat_audio" (
      "id" serial PRIMARY KEY NOT NULL,
      "kind" "enum_beat_audio_kind" DEFAULT 'preview',
      "alt" varchar,
      "prefix" varchar,
      "url" varchar,
      "thumbnail_u_r_l" varchar,
      "filename" varchar,
      "mime_type" varchar,
      "filesize" numeric,
      "width" numeric,
      "height" numeric,
      "focal_x" numeric,
      "focal_y" numeric,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE "beats" (
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar NOT NULL,
      "short_description" varchar,
      "description" jsonb,
      "cover_image_id" integer,
      "preview_audio_id" integer,
      "duration_sec" numeric,
      "bpm" numeric,
      "musical_key" "enum_beats_musical_key",
      "exclusive_available" boolean DEFAULT true,
      "beatstars_url" varchar,
      "badge" varchar,
      "featured" boolean DEFAULT false,
      "order" numeric DEFAULT 0,
      "catalog_hash" varchar,
      "published_at" timestamp(3) with time zone,
      "generate_slug" boolean DEFAULT true,
      "slug" varchar NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "_status" "enum_beats_status" DEFAULT 'draft'
    );

    CREATE TABLE "beats_licenses" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "type" "enum_beats_licenses_type" NOT NULL,
      "label" varchar,
      "price" numeric NOT NULL,
      "currency" "enum_beats_licenses_currency" DEFAULT 'USD' NOT NULL,
      "includes" varchar,
      "usage_limits" varchar,
      "polar_product_id" varchar,
      "polar_checkout_link" varchar,
      "active" boolean DEFAULT true
    );

    CREATE TABLE "beats_genres" (
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "value" "enum_beats_genres",
      "id" serial PRIMARY KEY NOT NULL
    );

    CREATE TABLE "beats_moods" (
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "value" "enum_beats_moods",
      "id" serial PRIMARY KEY NOT NULL
    );

    CREATE TABLE "_beats_v" (
      "id" serial PRIMARY KEY NOT NULL,
      "parent_id" integer,
      "version_title" varchar,
      "version_short_description" varchar,
      "version_description" jsonb,
      "version_cover_image_id" integer,
      "version_preview_audio_id" integer,
      "version_duration_sec" numeric,
      "version_bpm" numeric,
      "version_musical_key" "enum__beats_v_version_musical_key",
      "version_exclusive_available" boolean DEFAULT true,
      "version_beatstars_url" varchar,
      "version_badge" varchar,
      "version_featured" boolean DEFAULT false,
      "version_order" numeric DEFAULT 0,
      "version_catalog_hash" varchar,
      "version_published_at" timestamp(3) with time zone,
      "version_generate_slug" boolean DEFAULT true,
      "version_slug" varchar,
      "version_updated_at" timestamp(3) with time zone,
      "version_created_at" timestamp(3) with time zone,
      "version__status" "enum__beats_v_version_status" DEFAULT 'draft',
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "latest" boolean
    );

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

    CREATE TABLE "_beats_v_version_genres" (
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "value" "enum__beats_v_version_genres",
      "id" serial PRIMARY KEY NOT NULL
    );

    CREATE TABLE "_beats_v_version_moods" (
      "order" integer NOT NULL,
      "parent_id" integer NOT NULL,
      "value" "enum__beats_v_version_moods",
      "id" serial PRIMARY KEY NOT NULL
    );

    CREATE TABLE "sample_packs" (
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar NOT NULL,
      "short_description" varchar,
      "description" jsonb,
      "cover_image_id" integer,
      "preview_audio_id" integer,
      "file_count" numeric,
      "total_samples" numeric,
      "formats" varchar DEFAULT '24-bit WAV',
      "price" numeric NOT NULL,
      "currency" "enum_sample_packs_currency" DEFAULT 'USD' NOT NULL,
      "polar_product_id" varchar,
      "polar_checkout_link" varchar,
      "beatstars_url" varchar,
      "badge" varchar,
      "featured" boolean DEFAULT false,
      "order" numeric DEFAULT 0,
      "catalog_hash" varchar,
      "published_at" timestamp(3) with time zone,
      "generate_slug" boolean DEFAULT true,
      "slug" varchar NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "_status" "enum_sample_packs_status" DEFAULT 'draft'
    );

    CREATE TABLE "_sample_packs_v" (
      "id" serial PRIMARY KEY NOT NULL,
      "parent_id" integer,
      "version_title" varchar,
      "version_short_description" varchar,
      "version_description" jsonb,
      "version_cover_image_id" integer,
      "version_preview_audio_id" integer,
      "version_file_count" numeric,
      "version_total_samples" numeric,
      "version_formats" varchar DEFAULT '24-bit WAV',
      "version_price" numeric,
      "version_currency" "enum__sample_packs_v_version_currency" DEFAULT 'USD',
      "version_polar_product_id" varchar,
      "version_polar_checkout_link" varchar,
      "version_beatstars_url" varchar,
      "version_badge" varchar,
      "version_featured" boolean DEFAULT false,
      "version_order" numeric DEFAULT 0,
      "version_catalog_hash" varchar,
      "version_published_at" timestamp(3) with time zone,
      "version_generate_slug" boolean DEFAULT true,
      "version_slug" varchar,
      "version_updated_at" timestamp(3) with time zone,
      "version_created_at" timestamp(3) with time zone,
      "version__status" "enum__sample_packs_v_version_status" DEFAULT 'draft',
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "latest" boolean
    );

    CREATE TABLE "beat_licenses" (
      "id" serial PRIMARY KEY NOT NULL,
      "general_note" varchar,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE "beat_licenses_tiers" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "type" "enum_beat_licenses_tiers_type" NOT NULL,
      "label" varchar,
      "default_price" numeric,
      "includes" varchar,
      "usage_limits" varchar,
      "terms" varchar
    );

    ALTER TABLE "beats" ADD CONSTRAINT "beats_cover_image_id_media_id_fk"
      FOREIGN KEY ("cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "beats" ADD CONSTRAINT "beats_preview_audio_id_beat_audio_id_fk"
      FOREIGN KEY ("preview_audio_id") REFERENCES "public"."beat_audio"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "beats_licenses" ADD CONSTRAINT "beats_licenses_parent_id_beats_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."beats"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "beats_genres" ADD CONSTRAINT "beats_genres_parent_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "public"."beats"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "beats_moods" ADD CONSTRAINT "beats_moods_parent_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "public"."beats"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_beats_v" ADD CONSTRAINT "_beats_v_parent_id_beats_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "public"."beats"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "_beats_v" ADD CONSTRAINT "_beats_v_version_cover_image_id_media_id_fk"
      FOREIGN KEY ("version_cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "_beats_v" ADD CONSTRAINT "_beats_v_version_preview_audio_id_beat_audio_id_fk"
      FOREIGN KEY ("version_preview_audio_id") REFERENCES "public"."beat_audio"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "_beats_v_version_licenses" ADD CONSTRAINT "_beats_v_version_licenses_parent_id__beats_v_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."_beats_v"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_beats_v_version_genres" ADD CONSTRAINT "_beats_v_version_genres_parent_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "public"."_beats_v"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_beats_v_version_moods" ADD CONSTRAINT "_beats_v_version_moods_parent_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "public"."_beats_v"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "sample_packs" ADD CONSTRAINT "sample_packs_cover_image_id_media_id_fk"
      FOREIGN KEY ("cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "sample_packs" ADD CONSTRAINT "sample_packs_preview_audio_id_beat_audio_id_fk"
      FOREIGN KEY ("preview_audio_id") REFERENCES "public"."beat_audio"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "_sample_packs_v" ADD CONSTRAINT "_sample_packs_v_parent_id_sample_packs_id_fk"
      FOREIGN KEY ("parent_id") REFERENCES "public"."sample_packs"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "_sample_packs_v" ADD CONSTRAINT "_sample_packs_v_version_cover_image_id_media_id_fk"
      FOREIGN KEY ("version_cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "_sample_packs_v" ADD CONSTRAINT "_sample_packs_v_version_preview_audio_id_beat_audio_id_fk"
      FOREIGN KEY ("version_preview_audio_id") REFERENCES "public"."beat_audio"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "beat_licenses_tiers" ADD CONSTRAINT "beat_licenses_tiers_parent_id_beat_licenses_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."beat_licenses"("id") ON DELETE cascade ON UPDATE no action;

    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "beats_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "beat_audio_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sample_packs_id" integer;

    CREATE INDEX "beat_audio_filename_idx" ON "beat_audio" USING btree ("filename");
    CREATE INDEX "beat_audio_updated_at_idx" ON "beat_audio" USING btree ("updated_at");
    CREATE INDEX "beat_audio_created_at_idx" ON "beat_audio" USING btree ("created_at");

    CREATE INDEX "beats_cover_image_idx" ON "beats" USING btree ("cover_image_id");
    CREATE INDEX "beats_preview_audio_idx" ON "beats" USING btree ("preview_audio_id");
    CREATE UNIQUE INDEX "beats_slug_idx" ON "beats" USING btree ("slug");
    CREATE INDEX "beats_updated_at_idx" ON "beats" USING btree ("updated_at");
    CREATE INDEX "beats_created_at_idx" ON "beats" USING btree ("created_at");
    CREATE INDEX "beats__status_idx" ON "beats" USING btree ("_status");

    CREATE INDEX "beats_licenses_order_idx" ON "beats_licenses" USING btree ("_order");
    CREATE INDEX "beats_licenses_parent_id_idx" ON "beats_licenses" USING btree ("_parent_id");

    CREATE INDEX "beats_genres_order_idx" ON "beats_genres" USING btree ("order");
    CREATE INDEX "beats_genres_parent_id_idx" ON "beats_genres" USING btree ("parent_id");
    CREATE INDEX "beats_moods_order_idx" ON "beats_moods" USING btree ("order");
    CREATE INDEX "beats_moods_parent_id_idx" ON "beats_moods" USING btree ("parent_id");

    CREATE INDEX "_beats_v_parent_idx" ON "_beats_v" USING btree ("parent_id");
    CREATE INDEX "_beats_v_version_version_slug_idx" ON "_beats_v" USING btree ("version_slug");
    CREATE INDEX "_beats_v_version_version_cover_image_idx" ON "_beats_v" USING btree ("version_cover_image_id");
    CREATE INDEX "_beats_v_version_version_preview_audio_idx" ON "_beats_v" USING btree ("version_preview_audio_id");
    CREATE INDEX "_beats_v_version_version_updated_at_idx" ON "_beats_v" USING btree ("version_updated_at");
    CREATE INDEX "_beats_v_version_version_created_at_idx" ON "_beats_v" USING btree ("version_created_at");
    CREATE INDEX "_beats_v_version_version__status_idx" ON "_beats_v" USING btree ("version__status");
    CREATE INDEX "_beats_v_created_at_idx" ON "_beats_v" USING btree ("created_at");
    CREATE INDEX "_beats_v_updated_at_idx" ON "_beats_v" USING btree ("updated_at");
    CREATE INDEX "_beats_v_latest_idx" ON "_beats_v" USING btree ("latest");

    CREATE INDEX "_beats_v_version_licenses_order_idx" ON "_beats_v_version_licenses" USING btree ("_order");
    CREATE INDEX "_beats_v_version_licenses_parent_id_idx" ON "_beats_v_version_licenses" USING btree ("_parent_id");
    CREATE INDEX "_beats_v_version_genres_order_idx" ON "_beats_v_version_genres" USING btree ("order");
    CREATE INDEX "_beats_v_version_genres_parent_id_idx" ON "_beats_v_version_genres" USING btree ("parent_id");
    CREATE INDEX "_beats_v_version_moods_order_idx" ON "_beats_v_version_moods" USING btree ("order");
    CREATE INDEX "_beats_v_version_moods_parent_id_idx" ON "_beats_v_version_moods" USING btree ("parent_id");

    CREATE INDEX "sample_packs_cover_image_idx" ON "sample_packs" USING btree ("cover_image_id");
    CREATE INDEX "sample_packs_preview_audio_idx" ON "sample_packs" USING btree ("preview_audio_id");
    CREATE UNIQUE INDEX "sample_packs_slug_idx" ON "sample_packs" USING btree ("slug");
    CREATE INDEX "sample_packs_updated_at_idx" ON "sample_packs" USING btree ("updated_at");
    CREATE INDEX "sample_packs_created_at_idx" ON "sample_packs" USING btree ("created_at");
    CREATE INDEX "sample_packs__status_idx" ON "sample_packs" USING btree ("_status");

    CREATE INDEX "_sample_packs_v_parent_idx" ON "_sample_packs_v" USING btree ("parent_id");
    CREATE INDEX "_sample_packs_v_version_version_slug_idx" ON "_sample_packs_v" USING btree ("version_slug");
    CREATE INDEX "_sample_packs_v_version_version_cover_image_idx" ON "_sample_packs_v" USING btree ("version_cover_image_id");
    CREATE INDEX "_sample_packs_v_version_version_preview_audio_idx" ON "_sample_packs_v" USING btree ("version_preview_audio_id");
    CREATE INDEX "_sample_packs_v_version_version_updated_at_idx" ON "_sample_packs_v" USING btree ("version_updated_at");
    CREATE INDEX "_sample_packs_v_version_version_created_at_idx" ON "_sample_packs_v" USING btree ("version_created_at");
    CREATE INDEX "_sample_packs_v_version_version__status_idx" ON "_sample_packs_v" USING btree ("version__status");
    CREATE INDEX "_sample_packs_v_created_at_idx" ON "_sample_packs_v" USING btree ("created_at");
    CREATE INDEX "_sample_packs_v_updated_at_idx" ON "_sample_packs_v" USING btree ("updated_at");
    CREATE INDEX "_sample_packs_v_latest_idx" ON "_sample_packs_v" USING btree ("latest");

    CREATE UNIQUE INDEX "beat_licenses_tiers_type_idx" ON "beat_licenses_tiers" USING btree ("type");
    CREATE INDEX "beat_licenses_tiers_order_idx" ON "beat_licenses_tiers" USING btree ("_order");
    CREATE INDEX "beat_licenses_tiers_parent_id_idx" ON "beat_licenses_tiers" USING btree ("_parent_id");

    ALTER TABLE "payload_locked_documents_rels"
      ADD CONSTRAINT "payload_locked_documents_rels_beats_fk"
      FOREIGN KEY ("beats_id") REFERENCES "public"."beats"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "payload_locked_documents_rels"
      ADD CONSTRAINT "payload_locked_documents_rels_beat_audio_fk"
      FOREIGN KEY ("beat_audio_id") REFERENCES "public"."beat_audio"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "payload_locked_documents_rels"
      ADD CONSTRAINT "payload_locked_documents_rels_sample_packs_fk"
      FOREIGN KEY ("sample_packs_id") REFERENCES "public"."sample_packs"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX "payload_locked_documents_rels_beats_id_idx"
      ON "payload_locked_documents_rels" USING btree ("beats_id");
    CREATE INDEX "payload_locked_documents_rels_beat_audio_id_idx"
      ON "payload_locked_documents_rels" USING btree ("beat_audio_id");
    CREATE INDEX "payload_locked_documents_rels_sample_packs_id_idx"
      ON "payload_locked_documents_rels" USING btree ("sample_packs_id");
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_beats_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_beat_audio_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sample_packs_fk";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_beats_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_beat_audio_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_sample_packs_id_idx";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "beats_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "beat_audio_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "sample_packs_id";

    DROP TABLE "beat_licenses_tiers" CASCADE;
    DROP TABLE "beat_licenses" CASCADE;
    DROP TABLE "_sample_packs_v" CASCADE;
    DROP TABLE "sample_packs" CASCADE;
    DROP TABLE "_beats_v_version_moods" CASCADE;
    DROP TABLE "_beats_v_version_genres" CASCADE;
    DROP TABLE "_beats_v_version_licenses" CASCADE;
    DROP TABLE "_beats_v" CASCADE;
    DROP TABLE "beats_moods" CASCADE;
    DROP TABLE "beats_genres" CASCADE;
    DROP TABLE "beats_licenses" CASCADE;
    DROP TABLE "beats" CASCADE;
    DROP TABLE "beat_audio" CASCADE;

    DROP TYPE "public"."enum_beat_licenses_tiers_type";
    DROP TYPE "public"."enum__sample_packs_v_version_currency";
    DROP TYPE "public"."enum__sample_packs_v_version_status";
    DROP TYPE "public"."enum_sample_packs_currency";
    DROP TYPE "public"."enum_sample_packs_status";
    DROP TYPE "public"."enum__beats_v_version_licenses_currency";
    DROP TYPE "public"."enum__beats_v_version_licenses_type";
    DROP TYPE "public"."enum__beats_v_version_moods";
    DROP TYPE "public"."enum__beats_v_version_genres";
    DROP TYPE "public"."enum__beats_v_version_musical_key";
    DROP TYPE "public"."enum__beats_v_version_status";
    DROP TYPE "public"."enum_beats_licenses_currency";
    DROP TYPE "public"."enum_beats_licenses_type";
    DROP TYPE "public"."enum_beats_moods";
    DROP TYPE "public"."enum_beats_genres";
    DROP TYPE "public"."enum_beats_musical_key";
    DROP TYPE "public"."enum_beats_status";
    DROP TYPE "public"."enum_beat_audio_kind";
  `)
}
