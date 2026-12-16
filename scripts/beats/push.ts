import type { Payload } from 'payload'

import {
  itemHash,
  resolveBeatTiers,
  TIER_LABELS,
  type BeatSource,
  type Catalog,
  type CatalogFile,
  type LicenseTierType,
  type PackSource,
} from './catalog'
import {
  probeDuration,
  upsertBeatDoc,
  upsertPackDoc,
  uploadCover,
  uploadPreview,
} from './cms'
import { createPolarClient, ensurePolarProduct, type PolarProductResult } from './polar'
import { readSyncState, writeSyncState, type PolarTierState } from './state'

/**
 * Which catalog files each license tier delivers. Buyers never receive the
 * tagged preview — clean assets only.
 */
export function beatTierFiles(beat: BeatSource, tier: LicenseTierType): CatalogFile[] {
  const { master, cleanMp3, stems } = beat
  const everything = [...(master ? [master] : []), ...stems, ...(cleanMp3 ? [cleanMp3] : [])]
  switch (tier) {
    case 'mp3-lease':
      return cleanMp3 ? [cleanMp3] : master ? [master] : []
    case 'wav-lease':
      return master ? [master] : []
    case 'trackout':
      return master ? [master, ...stems] : []
    case 'unlimited':
    case 'exclusive':
      return everything
  }
}

interface PushOpts {
  dryRun: boolean
  polar: boolean
}

async function pushBeat(payload: Payload, catalog: Catalog, beat: BeatSource, opts: PushOpts): Promise<void> {
  const hash = itemHash(beat)
  const state = await readSyncState(beat.dir)

  if (state.catalogHash === hash && state.cmsId) {
    console.log(`  = ${beat.slug} up to date`)
    return
  }

  const tiers = resolveBeatTiers(beat, catalog.defaults)

  if (opts.dryRun) {
    for (const tier of tiers) {
      const files = tier.active ? beatTierFiles(beat, tier.type) : []
      console.log(
        `  ~ ${beat.slug} ${tier.type}: ${tier.active ? 'ACTIVE' : 'hidden'} $${tier.price} → ${files.length || 'no'} file(s)`,
      )
    }
    return
  }

  const client = opts.polar ? createPolarClient() : null
  const results: Partial<Record<LicenseTierType, PolarProductResult>> = {}
  const polarState: Record<string, PolarTierState> = { ...state.polar }

  if (!client) {
    console.warn(`  ! ${beat.slug}: POLAR_ACCESS_TOKEN missing — pushing CMS doc without checkout links`)
  }

  for (const tier of tiers) {
    if (!tier.active) continue
    if (!client) break
    const files = beatTierFiles(beat, tier.type)
    // An exclusive with no unique files is pointless; leases without their
    // file simply can't be sold yet.
    if (files.length === 0) {
      console.warn(`  ! ${beat.slug} ${tier.type}: no deliverable files — tier skipped`)
      continue
    }
    const result = await ensurePolarProduct(
      client!,
      {
        name: `${beat.title} - ${tier.label ?? TIER_LABELS[tier.type]}`,
        description: beat.meta.shortDescription ?? undefined,
        price: tier.price,
        currency: catalog.defaults.currency,
        files,
        metadata: { slug: beat.slug, tier: tier.type, kind: 'beat' },
      },
      state.polar?.[tier.type] ?? {},
      false,
    )
    results[tier.type] = result
    polarState[tier.type] = {
      productId: result.productId,
      benefitId: result.benefitId,
      checkoutLinkId: result.checkoutLinkId,
      checkoutUrl: result.checkoutUrl,
      priceCents: Math.round(tier.price * 100),
      files: result.files,
    }
  }

  const cover = await uploadCover(payload, beat.slug, beat.cover, state.media ?? {})
  const preview = await uploadPreview(payload, beat.slug, beat.preview, 'preview', state.media ?? {})
  const durationSec = beat.preview ? probeDuration(beat.preview.path) : null

  const licenses = tiers.map((tier) => ({
    ...tier,
    polarProductId: results[tier.type]?.productId,
    polarCheckoutLink: results[tier.type]?.checkoutUrl,
  }))

  const docId = await upsertBeatDoc(payload, {
    beat,
    hash,
    mediaDocIds: {
      cover: cover?.docId ?? state.media?.coverDocId,
      preview: preview?.docId ?? state.media?.previewDocId,
    },
    durationSec,
    licenses,
    catalog,
  })

  await writeSyncState(beat.dir, {
    catalogHash: hash,
    pushedAt: new Date().toISOString(),
    cmsId: docId,
    cmsBeatId: docId,
    media: {
      coverDocId: cover?.docId ?? state.media?.coverDocId,
      previewDocId: preview?.docId ?? state.media?.previewDocId,
      coverHash: beat.cover?.sha256,
      previewHash: beat.preview?.sha256,
    },
    polar: polarState,
  })
  console.log(`  + ${beat.slug} pushed (${Object.keys(results).length} tier(s) live)`)
}

async function pushPack(payload: Payload, catalog: Catalog, pack: PackSource, opts: PushOpts): Promise<void> {
  const hash = itemHash(pack)
  const state = await readSyncState(pack.dir)
  if (state.catalogHash === hash && state.cmsId) {
    console.log(`  = ${pack.slug} up to date`)
    return
  }

  const deliverables = pack.archive ? [pack.archive] : pack.sampleFiles
  if (opts.dryRun) {
    console.log(`  ~ ${pack.slug} (dry run): $${pack.meta.price}, ${deliverables.length} file(s)`)
    return
  }

  let result: PolarProductResult | undefined
  if (deliverables.length === 0) {
    console.warn(`  ! ${pack.slug}: no pack.zip and no files/ — pushing without a checkout link`)
  } else if (!opts.polar) {
    console.warn(`  ! ${pack.slug}: POLAR_ACCESS_TOKEN missing — pushing without a checkout link`)
  } else {
    result = await ensurePolarProduct(
      createPolarClient(),
      {
        name: pack.title,
        description: pack.meta.shortDescription ?? undefined,
        price: pack.meta.price,
        currency: pack.meta.currency ?? catalog.defaults.currency,
        files: deliverables,
        metadata: { slug: pack.slug, kind: 'pack' },
      },
      state.polar?.pack ?? {},
      false,
    )
  }

  const cover = await uploadCover(payload, pack.slug, pack.cover, state.media ?? {})
  const preview = await uploadPreview(payload, pack.slug, pack.preview, 'pack-preview', state.media ?? {})

  const docId = await upsertPackDoc(payload, {
    pack,
    hash,
    mediaDocIds: {
      cover: cover?.docId ?? state.media?.coverDocId,
      preview: preview?.docId ?? state.media?.previewDocId,
    },
    fileCount: pack.meta.totalSamples ?? deliverables.length,
    polar: { productId: result?.productId, checkoutLink: result?.checkoutUrl },
    catalog,
  })

  await writeSyncState(pack.dir, {
    catalogHash: hash,
    pushedAt: new Date().toISOString(),
    cmsId: docId,
    media: {
      coverDocId: cover?.docId ?? state.media?.coverDocId,
      previewDocId: preview?.docId ?? state.media?.previewDocId,
      coverHash: pack.cover?.sha256,
      previewHash: pack.preview?.sha256,
    },
    polar: result
      ? {
          ...state.polar,
          pack: {
            productId: result.productId,
            benefitId: result.benefitId,
            checkoutLinkId: result.checkoutLinkId,
            checkoutUrl: result.checkoutUrl,
            priceCents: Math.round(pack.meta.price * 100),
            files: result.files,
          },
        }
      : state.polar,
  })
  console.log(`  + ${pack.slug} pushed`)
}

export async function runPush(
  payload: Payload,
  catalog: Catalog,
  opts: { dryRun?: boolean; only?: string } = {},
): Promise<void> {
  const o: PushOpts = { dryRun: !!opts.dryRun, polar: !!process.env.POLAR_ACCESS_TOKEN }
  const beats = opts.only ? catalog.beats.filter((b) => b.slug === opts.only) : catalog.beats
  const packs = opts.only ? catalog.packs.filter((p) => p.slug === opts.only) : catalog.packs
  if (opts.only && beats.length === 0 && packs.length === 0) {
    throw new Error(`no catalog item with slug: ${opts.only}`)
  }

  for (const beat of beats) await pushBeat(payload, catalog, beat, o)
  for (const pack of packs) await pushPack(payload, catalog, pack, o)
}

export async function runCheck(catalog: Catalog): Promise<number> {
  let problems = 0
  const fail = (msg: string) => {
    console.error(`  ✗ ${msg}`)
    problems += 1
  }
  const warn = (msg: string) => console.warn(`  ! ${msg}`)

  for (const issue of catalog.issues) fail(`catalog: ${issue}`)

  for (const beat of catalog.beats) {
    for (const issue of beat.issues) fail(`${beat.slug}: ${issue}`)
    const tiers = resolveBeatTiers(beat, catalog.defaults).filter((t) => t.active)
    const priced = tiers.filter((t) => t.type !== 'exclusive')
    const prices = priced.map((t) => t.price)
    if (prices.length > 1 && prices.some((p, i) => i > 0 && p < prices[i - 1])) {
      warn(`${beat.slug}: tier prices not ascending (${prices.join(', ')})`)
    }
    for (const tier of tiers) {
      if (tier.type !== 'exclusive' && beatTierFiles(beat, tier.type).length === 0) {
        fail(`${beat.slug} ${tier.type}: active but has no deliverable files`)
      }
    }
    const state = await readSyncState(beat.dir)
    const hash = itemHash(beat)
    console.log(
      `  ${state.catalogHash === hash && state.cmsId ? '✓' : '→'} ${beat.slug}: ` +
        `CMS ${state.catalogHash === hash ? 'synced' : 'pending'} · ` +
        `BeatStars ${await beatstarBundleCurrent(beat) ? 'bundled' : 'not bundled'}`,
    )
  }

  for (const pack of catalog.packs) {
    for (const issue of pack.issues) fail(`${pack.slug}: ${issue}`)
  }

  console.log(
    `\n${catalog.beats.length} beats, ${catalog.packs.length} packs — ${problems === 0 ? 'OK' : `${problems} issue(s)`}`,
  )
  return problems
}

/** BeatStars bundle freshness is reported here; import kept late to avoid cycles. */
async function beatstarBundleCurrent(beat: BeatSource): Promise<boolean> {
  const { isBundleCurrent } = await import('./beatstars')
  return isBundleCurrent(beat)
}
