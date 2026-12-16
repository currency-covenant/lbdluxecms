import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Per-item sync state, stored INSIDE the catalog folder so the master
 * library remains self-describing (delete the folder, nothing is orphaned).
 *
 *   .sync.json        → Polar + CMS bookkeeping (written by `push`)
 *   .beatstars.json   → bundle bookkeeping (written by `beatstars`)
 */

export interface PolarTierState {
  productId?: string
  benefitId?: string
  checkoutLinkId?: string
  checkoutUrl?: string
  priceCents?: number
  /** file path → { fileId, sha256 } */
  files?: Record<string, { fileId: string; sha256: string }>
}

export interface SyncState {
  catalogHash?: string
  pushedAt?: string
  cmsId?: number
  cmsBeatId?: number
  media?: { coverDocId?: number; previewDocId?: number; coverHash?: string; previewHash?: string }
  polar?: Record<string, PolarTierState>
}

export interface BeatstarsState {
  catalogHash?: string
  bundledAt?: string
  outDir?: string
}

async function readState<T>(file: string): Promise<T> {
  if (!existsSync(file)) return {} as T
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T
  } catch {
    return {} as T
  }
}

async function writeState(file: string, state: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
}

export const syncStatePath = (dir: string) => path.join(dir, '.sync.json')
export const beatstarsStatePath = (dir: string) => path.join(dir, '.beatstars.json')

export const readSyncState = (dir: string) => readState<SyncState>(syncStatePath(dir))
export const writeSyncState = (dir: string, s: SyncState) => writeState(syncStatePath(dir), s)
export const readBeatstarsState = (dir: string) => readState<BeatstarsState>(beatstarsStatePath(dir))
export const writeBeatstarsState = (dir: string, s: BeatstarsState) =>
  writeState(beatstarsStatePath(dir), s)
