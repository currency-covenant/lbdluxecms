import { createHash } from 'node:crypto'
import { BEAT_GENRE_OPTIONS, BEAT_MOOD_OPTIONS, MUSICAL_KEY_OPTIONS } from '../../src/collections/Beats/tiers'

import { existsSync } from 'node:fs'
import { mkdtempSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

/**
 * The local master catalog (default: ~/Beats/lbdluxe-catalog).
 *
 * Layout:
 *   catalog.json               defaults: currency + tier definitions/prices
 *   beats/<slug>/
 *     beat.json                metadata (everything not inferable from files)
 *     preview.tagged.mp3       tagged preview → CMS + BeatStars bundle
 *     master.wav               clean master → Polar delivery + bundle
 *     stems/*.wav              trackout stems → Polar + bundle
 *     cover.jpg|png|webp       cover art → CMS media + bundle
 *     .sync.json               written by `push` (Polar/CMS state)
 *     .beatstars.json          written by `beatstars` (bundle state)
 *   packs/<slug>/
 *     pack.json
 *     pack.zip                 delivered archive → Polar + bundle
 *     preview.mp3              optional preview loop
 *     cover.jpg
 *
 * Slugs come from the folder name. Files are content-hashed so `push` only
 * touches what actually changed.
 */

export type LicenseTierType =
  | 'mp3-lease'
  | 'wav-lease'
  | 'trackout'
  | 'unlimited'
  | 'exclusive'

export const TIER_TYPES: LicenseTierType[] = [
  'mp3-lease',
  'wav-lease',
  'trackout',
  'unlimited',
  'exclusive',
]

export const TIER_LABELS: Record<LicenseTierType, string> = {
  'mp3-lease': 'MP3 Lease',
  'wav-lease': 'WAV Lease',
  trackout: 'Trackout Lease',
  unlimited: 'Unlimited Lease',
  exclusive: 'Exclusive Rights',
}

export interface TierDefaults {
  type: LicenseTierType
  price: number
  label?: string
  includes?: string
  usageLimits?: string
}

export interface CatalogDefaults {
  currency: 'USD' | 'EUR' | 'GBP'
  tiers: TierDefaults[]
}

export interface BeatOverride {
  price?: number
  label?: string
  includes?: string
  usageLimits?: string
  active?: boolean
}

export interface BeatMeta {
  title?: string
  shortDescription?: string
  description?: string
  bpm?: number
  musicalKey?: string
  genres?: string[]
  moods?: string[]
  badge?: string
  featured?: boolean
  order?: number
  exclusiveAvailable?: boolean
  beatstarsUrl?: string
  published?: boolean
  /** Per-tier overrides on top of catalog.json defaults. */
  licenses?: Partial<Record<LicenseTierType, BeatOverride>>
  /** Mark the exclusive as sold without deleting the tier. */
  exclusiveSold?: boolean
}

export interface PackMeta {
  title?: string
  shortDescription?: string
  description?: string
  price: number
  currency?: 'USD' | 'EUR' | 'GBP'
  formats?: string
  totalSamples?: number
  badge?: string
  featured?: boolean
  order?: number
  beatstarsUrl?: string
  published?: boolean
}

export interface CatalogFile {
  /** Absolute path. */
  path: string
  name: string
  size: number
  /** Content hash, computed lazily once and cached on the object. */
  sha256: string
  mimeType: string
}

export interface BeatSource {
  kind: 'beat'
  slug: string
  dir: string
  meta: BeatMeta
  title: string
  cover?: CatalogFile
  preview?: CatalogFile
  master?: CatalogFile
  /** Optional clean (untagged) MP3 for the MP3-lease tier; WAV master is the fallback. */
  cleanMp3?: CatalogFile
  stems: CatalogFile[]
  issues: string[]
}

export interface PackSource {
  kind: 'pack'
  slug: string
  dir: string
  meta: PackMeta
  title: string
  cover?: CatalogFile
  archive?: CatalogFile
  preview?: CatalogFile
  /** Individual sample files, counted for fileCount. */
  sampleFiles: CatalogFile[]
  issues: string[]
}

export interface Catalog {
  dir: string
  defaults: CatalogDefaults
  beats: BeatSource[]
  packs: PackSource[]
  issues: string[]
}

const MIME_BY_EXT: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.zip': 'application/zip',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
}

export function mimeFor(file: string): string {
  return MIME_BY_EXT[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
}

export async function hashFile(file: string): Promise<string> {
  const buf = await readFile(file)
  return createHash('sha256').update(buf).digest('hex')
}

async function catalogFile(file: string): Promise<CatalogFile> {
  const [sha256, st] = await Promise.all([hashFile(file), stat(file)])
  return {
    path: file,
    name: path.basename(file),
    size: st.size,
    sha256,
    mimeType: mimeFor(file),
  }
}

/** Stable hash over everything that defines the item: metadata + files. */
export function itemHash(item: BeatSource | PackSource): string {
  const files: [string, string][] = []
  if (item.kind === 'beat') {
    for (const f of [item.cover, item.preview, item.master, item.cleanMp3, ...item.stems]) {
      if (f) files.push([f.name, f.sha256])
    }
  } else {
    for (const f of [item.cover, item.archive, item.preview]) {
      if (f) files.push([f.name, f.sha256])
    }
  }
  files.sort(([a], [b]) => a.localeCompare(b))
  const payload = JSON.stringify({ meta: item.meta, files })
  return createHash('sha256').update(payload).digest('hex').slice(0, 16)
}

export function defaultCatalogDir(): string {
  return process.env.BEATS_CATALOG_DIR || path.join(os.homedir(), 'Beats', 'lbdluxe-catalog')
}

async function findFirst(dir: string, candidates: string[]): Promise<string | undefined> {
  for (const c of candidates) {
    const p = path.join(dir, c)
    if (existsSync(p)) return p
  }
  // glob-ish fallback for pattern families like cover.*
  return undefined
}

async function pickByExt(dir: string, exts: string[]): Promise<string | undefined> {
  try {
    const entries = await readdir(dir)
    const hit = entries
      .filter((e) => exts.includes(path.extname(e).toLowerCase()))
      .sort()[0]
    return hit ? path.join(dir, hit) : undefined
  } catch {
    return undefined
  }
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, 'utf8')) as T
}

async function loadBeat(dir: string, slug: string, defaults: CatalogDefaults): Promise<BeatSource> {
  const issues: string[] = []
  let meta: BeatMeta = {}
  const metaPath = path.join(dir, 'beat.json')
  if (existsSync(metaPath)) {
    try {
      meta = await readJson<BeatMeta>(metaPath)
    } catch (err) {
      issues.push(`beat.json is not valid JSON: ${(err as Error).message}`)
    }
  } else {
    issues.push('missing beat.json')
  }

  const cover = await pickByExt(dir, ['.jpg', '.jpeg', '.png', '.webp'])
  const preview = (await findFirst(dir, ['preview.tagged.mp3', 'preview-tagged.mp3', 'preview.mp3'])) ?? (await pickByExt(dir, ['.mp3']))
  const master = (await findFirst(dir, ['master.wav', 'beat.wav', 'clean.wav'])) ?? undefined
  const cleanMp3 = (await findFirst(dir, ['clean.mp3', 'master.mp3'])) ?? undefined
  const stemsDir = path.join(dir, 'stems')
  const stemFiles = existsSync(stemsDir)
    ? (await readdir(stemsDir)).filter((f) => f.toLowerCase().endsWith('.wav')).map((f) => path.join(stemsDir, f))
    : []

  if (!preview) issues.push('missing preview mp3 (preview.tagged.mp3)')
  if (!master) issues.push('missing master.wav — WAV/Trackout tiers cannot be delivered')
  if (!cover) issues.push('missing cover image (cover.jpg|png|webp)')

  const genres = BEAT_GENRE_OPTIONS as readonly string[]
  const moods = BEAT_MOOD_OPTIONS as readonly string[]
  const keys = MUSICAL_KEY_OPTIONS as readonly string[]
  for (const g of meta.genres ?? []) if (!genres.includes(g)) issues.push(`unknown genre: ${g}`)
  for (const m of meta.moods ?? []) if (!moods.includes(m)) issues.push(`unknown mood: ${m}`)
  if (meta.musicalKey && !keys.includes(meta.musicalKey)) issues.push(`unknown musical key: ${meta.musicalKey}`)
  if (meta.bpm != null && (meta.bpm < 40 || meta.bpm > 220)) issues.push(`bpm out of range 40..220: ${meta.bpm}`)

  const title = meta.title ?? slug.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())

  // Tier resolution: a tier is offered only when its files exist.
  void defaults
  return {
    kind: 'beat',
    slug,
    dir,
    meta,
    title,
    cover: cover ? await catalogFile(cover) : undefined,
    preview: preview ? await catalogFile(preview) : undefined,
    master: master ? await catalogFile(master) : undefined,
    cleanMp3: cleanMp3 ? await catalogFile(cleanMp3) : undefined,
    stems: await Promise.all(stemFiles.map(catalogFile)),
    issues,
  }
}

async function loadPack(dir: string, slug: string): Promise<PackSource> {
  const issues: string[] = []
  let meta: PackMeta = { price: 0 }
  const metaPath = path.join(dir, 'pack.json')
  if (existsSync(metaPath)) {
    try {
      meta = await readJson<PackMeta>(metaPath)
    } catch (err) {
      issues.push(`pack.json is not valid JSON: ${(err as Error).message}`)
    }
  } else {
    issues.push('missing pack.json')
  }

  const archive = (await findFirst(dir, ['pack.zip'])) ?? (await pickByExt(dir, ['.zip']))
  const preview = (await findFirst(dir, ['preview.mp3'])) ?? undefined
  const cover = await pickByExt(dir, ['.jpg', '.jpeg', '.png', '.webp'])
  const samplesDir = path.join(dir, 'files')
  const sampleFiles = existsSync(samplesDir)
    ? (await readdir(samplesDir)).map((f) => path.join(samplesDir, f))
    : []

  if (!archive && sampleFiles.length === 0) issues.push('missing pack.zip (or files/ folder)')
  if (!meta.price || meta.price <= 0) issues.push('pack.json needs a positive price')
  if (!cover) issues.push('missing cover image (cover.jpg|png|webp)')

  const title = meta.title ?? slug.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())

  return {
    kind: 'pack',
    slug,
    dir,
    meta,
    title,
    cover: cover ? await catalogFile(cover) : undefined,
    archive: archive ? await catalogFile(archive) : undefined,
    preview: preview ? await catalogFile(preview) : undefined,
    sampleFiles: await Promise.all(sampleFiles.map(catalogFile)),
    issues,
  }
}

export async function loadCatalog(dir = defaultCatalogDir()): Promise<Catalog> {
  const issues: string[] = []
  if (!existsSync(dir)) {
    throw new Error(`catalog directory not found: ${dir} (set BEATS_CATALOG_DIR)`)
  }

  let defaults: CatalogDefaults = { currency: 'USD', tiers: [] }
  const defaultsPath = path.join(dir, 'catalog.json')
  if (existsSync(defaultsPath)) {
    try {
      const raw = await readJson<Partial<CatalogDefaults>>(defaultsPath)
      defaults = {
        currency: (raw.currency as CatalogDefaults['currency']) ?? 'USD',
        tiers: raw.tiers ?? [],
      }
    } catch (err) {
      issues.push(`catalog.json is not valid JSON: ${(err as Error).message}`)
    }
  } else {
    issues.push('missing catalog.json (tier defaults + currency)')
  }
  const unknown = defaults.tiers.filter((t) => !TIER_TYPES.includes(t.type))
  if (unknown.length) issues.push(`catalog.json has unknown tier types: ${unknown.map((t) => t.type).join(', ')}`)

  const beats: BeatSource[] = []
  const packs: PackSource[] = []
  const slugs = new Set<string>()

  const beatsRoot = path.join(dir, 'beats')
  if (existsSync(beatsRoot)) {
    for (const entry of (await readdir(beatsRoot)).sort()) {
      const itemDir = path.join(beatsRoot, entry)
      if (!(await stat(itemDir)).isDirectory()) continue
      if (slugs.has(`beat:${entry}`)) issues.push(`duplicate beat slug: ${entry}`)
      slugs.add(`beat:${entry}`)
      beats.push(await loadBeat(itemDir, entry, defaults))
    }
  } else {
    issues.push('no beats/ folder in the catalog')
  }

  const packsRoot = path.join(dir, 'packs')
  if (existsSync(packsRoot)) {
    for (const entry of (await readdir(packsRoot)).sort()) {
      const itemDir = path.join(packsRoot, entry)
      if (!(await stat(itemDir)).isDirectory()) continue
      slugs.add(`pack:${entry}`)
      packs.push(await loadPack(itemDir, entry))
    }
  }

  return { dir, defaults, beats, packs, issues }
}

/** The tiers offered for a beat, merged: catalog.json defaults + beat.json overrides. */
export function resolveBeatTiers(
  beat: BeatSource,
  defaults: CatalogDefaults,
): (TierDefaults & { active: boolean })[] {
  const out: (TierDefaults & { active: boolean })[] = []
  const overrides = beat.meta.licenses ?? {}

  for (const tier of defaults.tiers) {
    const override = overrides[tier.type] ?? {}
    const active =
      override.active ??
      (tier.type === 'mp3-lease'
        ? !!beat.preview
        : tier.type === 'wav-lease'
          ? !!beat.master
          : tier.type === 'trackout'
            ? !!beat.master && beat.stems.length > 0
            : tier.type === 'unlimited'
              ? !!beat.master
              : beat.meta.exclusiveSold === true
                ? false
                : true)
    out.push({
      ...tier,
      ...stripUndefined({
        label: override.label,
        includes: override.includes,
        usageLimits: override.usageLimits,
      }),
      price: override.price ?? tier.price,
      type: tier.type,
      active,
    })
  }
  return out
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>
}

export function tmpBundleRoot(): string {
  return mkdtempSync(path.join(os.tmpdir(), 'lbdluxe-beats-'))
}
