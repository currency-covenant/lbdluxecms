import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'

import type { Payload, RequiredDataFromCollectionSlug } from 'payload'
import type { Beat } from '../../src/payload-types'

import type { CatalogFile, BeatSource, Catalog, PackSource, TierDefaults } from './catalog'

/**
 * Payload local-API helpers for `sync push`. Everything is keyed by slug and
 * guarded by the item's content hash, so re-running is cheap and safe.
 *
 * The local API takes uploads as in-memory `File` data (see
 * scripts/attach-lifewave-images.ts); masters are tens of MB, which is fine
 * for a one-shot CLI.
 */

export interface MediaResult {
  docId: number
  changed: boolean
}

interface UploadFileArg {
  data: Buffer
  mimetype: string
  name: string
  size: number
}

async function fileArg(file: CatalogFile, name: string): Promise<UploadFileArg> {
  const data = await readFile(file.path)
  return { data, mimetype: file.mimeType, name, size: data.byteLength }
}

export async function uploadCover(
  payload: Payload,
  slug: string,
  file: CatalogFile | undefined,
  state: { coverDocId?: number; coverHash?: string },
): Promise<MediaResult | null> {
  if (!file) return null
  const name = `${slug}-cover${file.name.replace(/^[^.]+/, '') || '.jpg'}`
  if (state.coverDocId && state.coverHash === file.sha256) return { docId: state.coverDocId, changed: false }
  const upload = await fileArg(file, name)
  try {
    if (state.coverDocId) {
      const doc = await payload.update({
        collection: 'media',
        id: state.coverDocId,
        data: { alt: `${slug} cover` },
        file: upload,
      })
      return { docId: doc.id, changed: true }
    }
  } catch {
    // doc vanished from the CMS — recreate below
  }
  const doc = await payload.create({
    collection: 'media',
    data: { alt: `${slug} cover` },
    file: upload,
  })
  return { docId: doc.id, changed: true }
}

export async function uploadPreview(
  payload: Payload,
  slug: string,
  file: CatalogFile | undefined,
  kind: 'preview' | 'pack-preview',
  state: { previewDocId?: number; previewHash?: string },
): Promise<MediaResult | null> {
  if (!file) return null
  const ext = file.name.slice(file.name.lastIndexOf('.')) || '.mp3'
  const name = `${slug}-${kind}${ext}`
  if (state.previewDocId && state.previewHash === file.sha256) {
    return { docId: state.previewDocId, changed: false }
  }
  const upload = await fileArg(file, name)
  try {
    if (state.previewDocId) {
      const doc = await payload.update({
        collection: 'beat-audio',
        id: state.previewDocId,
        data: { kind },
        file: upload,
      })
      return { docId: doc.id, changed: true }
    }
  } catch {
    // doc vanished — recreate
  }
  const doc = await payload.create({
    collection: 'beat-audio',
    data: { kind },
    file: upload,
  })
  return { docId: doc.id, changed: true }
}

/** Best-effort duration via ffprobe; null when the binary is unavailable. */
export function probeDuration(file: string): number | null {
  const res = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {
    encoding: 'utf8',
  })
  if (res.status !== 0) return null
  const seconds = Number.parseFloat(res.stdout.trim())
  return Number.isFinite(seconds) ? Math.round(seconds) : null
}

/** Minimal Lexical document from plain text (blank lines split paragraphs). */
export function textToLexical(text: string | undefined | null): Beat['description'] {
  if (!text) return null
  const paragraphs = text.split(/\n{2,}/).map((p) => ({
    type: 'paragraph',
    children: [{ type: 'text', text: p.trim(), format: 0, mode: 'normal', style: '', version: 1 }],
  }))
  return { root: { type: 'root', children: paragraphs, direction: null, format: '', indent: 0, version: 1 } } as unknown as Beat['description']
}

export interface BeatDocInput {
  beat: BeatSource
  hash: string
  mediaDocIds: { cover?: number; preview?: number }
  durationSec: number | null
  licenses: (TierDefaults & {
    active: boolean
    polarProductId?: string
    polarCheckoutLink?: string
    existingRowId?: string
  })[]
  catalog: Pick<Catalog, 'defaults'>
}

export async function upsertBeatDoc(payload: Payload, input: BeatDocInput): Promise<number> {
  const { beat, hash, mediaDocIds, durationSec, licenses, catalog } = input
  const existing = await payload.find({
    collection: 'beats',
    where: { slug: { equals: beat.slug } },
    limit: 1,
    draft: true,
    depth: 0,
  })
  const docId = existing.docs[0]?.id

  const data: RequiredDataFromCollectionSlug<'beats'> = {
    title: beat.title,
    ...(beat.meta.shortDescription ? { shortDescription: beat.meta.shortDescription } : {}),
    description: textToLexical(beat.meta.description),
    coverImage: mediaDocIds.cover ?? null,
    previewAudio: mediaDocIds.preview ?? null,
    durationSec,
    ...(beat.meta.bpm ? { bpm: beat.meta.bpm } : {}),
    ...(beat.meta.musicalKey ? { musicalKey: beat.meta.musicalKey as Beat['musicalKey'] } : {}),
    ...(beat.meta.genres?.length ? { genres: beat.meta.genres as Beat['genres'] } : {}),
    ...(beat.meta.moods?.length ? { moods: beat.meta.moods as Beat['moods'] } : {}),
    licenses: licenses.map((l) => ({
      id: l.existingRowId,
      type: l.type,
      label: l.label,
      price: l.price,
      currency: catalog.defaults.currency,
      includes: l.includes,
      usageLimits: l.usageLimits,
      polarProductId: l.polarProductId,
      polarCheckoutLink: l.polarCheckoutLink,
      active: l.active,
    })),
    exclusiveAvailable: beat.meta.exclusiveSold ? false : beat.meta.exclusiveAvailable ?? true,
    ...(beat.meta.beatstarsUrl ? { beatstarsUrl: beat.meta.beatstarsUrl } : {}),
    ...(beat.meta.badge ? { badge: beat.meta.badge } : {}),
    featured: beat.meta.featured ?? false,
    order: beat.meta.order ?? 0,
    catalogHash: hash,
    slug: beat.slug,
    _status: beat.meta.published === false ? 'draft' : 'published',
  }

  if (docId) {
    await payload.update({
      collection: 'beats',
      id: docId,
      data,
      draft: false,
      // revalidateTag from next/cache has no store in a CLI run
      context: { disableRevalidate: true },
    })
    return docId
  }
  const created = await payload.create({
    collection: 'beats',
    data,
    draft: false,
    context: { disableRevalidate: true },
  })
  return created.id
}

export interface PackDocInput {
  pack: PackSource
  hash: string
  mediaDocIds: { cover?: number; preview?: number }
  fileCount: number
  polar: { productId?: string; checkoutLink?: string }
  catalog: Pick<Catalog, 'defaults'>
}

export async function upsertPackDoc(payload: Payload, input: PackDocInput): Promise<number> {
  const { pack, hash, mediaDocIds, fileCount, polar, catalog } = input
  const existing = await payload.find({
    collection: 'sample-packs',
    where: { slug: { equals: pack.slug } },
    limit: 1,
    draft: true,
    depth: 0,
  })
  const docId = existing.docs[0]?.id

  const data: RequiredDataFromCollectionSlug<'sample-packs'> = {
    title: pack.title,
    ...(pack.meta.shortDescription ? { shortDescription: pack.meta.shortDescription } : {}),
    description: textToLexical(pack.meta.description),
    coverImage: mediaDocIds.cover ?? null,
    previewAudio: mediaDocIds.preview ?? null,
    fileCount,
    ...(pack.meta.totalSamples ? { totalSamples: pack.meta.totalSamples } : {}),
    formats: pack.meta.formats ?? '24-bit WAV',
    price: pack.meta.price,
    currency: pack.meta.currency ?? catalog.defaults.currency,
    polarProductId: polar.productId ?? null,
    polarCheckoutLink: polar.checkoutLink ?? null,
    ...(pack.meta.beatstarsUrl ? { beatstarsUrl: pack.meta.beatstarsUrl } : {}),
    ...(pack.meta.badge ? { badge: pack.meta.badge } : {}),
    featured: pack.meta.featured ?? false,
    order: pack.meta.order ?? 0,
    catalogHash: hash,
    slug: pack.slug,
    _status: pack.meta.published === false ? 'draft' : 'published',
  }

  if (docId) {
    await payload.update({
      collection: 'sample-packs',
      id: docId,
      data,
      draft: false,
      context: { disableRevalidate: true },
    })
    return docId
  }
  const created = await payload.create({
    collection: 'sample-packs',
    data,
    draft: false,
    context: { disableRevalidate: true },
  })
  return created.id
}
