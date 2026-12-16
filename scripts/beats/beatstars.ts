import { spawnSync } from 'node:child_process'
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import {
  itemHash,
  resolveBeatTiers,
  TIER_LABELS,
  type BeatSource,
  type Catalog,
  type PackSource,
} from './catalog'
import { readBeatstarsState, writeBeatstarsState } from './state'

/**
 * `sync beatstars` — the manual-upload kit.
 *
 * BeatStars offers no upload API, so instead of automating the impossible we
 * automate everything around it: a per-item folder with the exact files to
 * drag, and a checklist carrying every field (title, BPM, key, genres, tier
 * prices, license copy) so uploading is copy-paste-free typing at most.
 * The `.beatstars.json` marker makes `check` able to say what is unbundled.
 */

const TERMS_FALLBACK: Record<string, string> = {
  'mp3-lease': 'Tagged-off MP3 · 5,000 units · 1 music video · non-exclusive',
  'wav-lease': 'MP3 + WAV · 10,000 units · 1 music video · non-exclusive',
  trackout: 'MP3 + WAV + Stems · 20,000 units · 1 music video · non-exclusive',
  unlimited: 'MP3 + WAV + Stems · unlimited units · non-exclusive',
  exclusive: 'Full rights transfer · exclusive · beats removed from store on sale',
}

function slugOut(catalog: Catalog, outDir?: string): string {
  return outDir ?? path.join(catalog.dir, 'out', 'beatstars')
}

async function copy(src: string, destDir: string, name?: string): Promise<void> {
  await mkdir(destDir, { recursive: true })
  await copyFile(src, path.join(destDir, name ?? path.basename(src)))
}

function checklistBeat(beat: BeatSource, catalog: Catalog, terms: Record<string, string>): string {
  const tiers = resolveBeatTiers(beat, catalog.defaults).filter((t) => t.active)
  const lines: string[] = [
    `# BeatStars upload — ${beat.title}`,
    '',
    'Drag these into the BeatStars Studio upload:',
    ...(beat.preview ? ['- tagged preview: `tagged.mp3`'] : []),
    ...(beat.master ? ['- clean master: `master.wav`'] : []),
    ...(beat.cleanMp3 ? ['- clean mp3: `clean.mp3`'] : []),
    ...(beat.stems.length ? ['- stems: `stems.zip` (attach to trackout+ tiers)'] : []),
    ...(beat.cover ? ['- cover: `cover.*` (copied with its original extension)'] : []),
    '',
    '## Fields',
    '',
    `| Field | Value |`,
    `| --- | --- |`,
    `| Title | ${beat.title} |`,
    `| Genre | ${(beat.meta.genres ?? []).join(', ') || '—'} |`,
    `| Mood(s) | ${(beat.meta.moods ?? []).join(', ') || '—'} |`,
    `| BPM | ${beat.meta.bpm ?? '—'} |`,
    `| Key | ${beat.meta.musicalKey ?? '—'} |`,
    `| Description | ${beat.meta.shortDescription ?? '—'} |`,
    '',
    '## Licenses',
    '',
    '| Tier | Price | Terms |',
    '| --- | --- | --- |',
    ...tiers.map(
      (t) =>
        `| ${t.label ?? TIER_LABELS[t.type]} | $${t.price} | ${(terms[t.type] ?? TERMS_FALLBACK[t.type] ?? t.usageLimits ?? '').replace(/\|/g, '·')} |`,
    ),
    '',
    '_Paste each row as a custom license if your BeatStars account license presets differ._',
    '',
  ]
  return lines.join('\n')
}

function checklistPack(pack: PackSource, terms: Record<string, string>): string {
  return [
    `# BeatStars upload — ${pack.title} (sound pack)`,
    '',
    `- Archive: \`${pack.archive?.name ?? 'files/ (zip it first)'}\``,
    ...(pack.cover ? [`- Cover: \`${pack.cover.name}\``] : []),
    '',
    '| Field | Value |',
    '| --- | --- |',
    `| Title | ${pack.title} |`,
    `| Price | $${pack.meta.price} |`,
    `| Formats | ${pack.meta.formats ?? '24-bit WAV'} |`,
    `| Files | ${pack.meta.totalSamples ?? (pack.archive ? '—' : pack.sampleFiles.length)} |`,
    `| Description | ${pack.meta.shortDescription ?? '—'} |`,
    '',
    `Terms: ${terms.generalNote ?? 'Royalty-free. No re-sale of raw samples.'}`,
    '',
  ].join('\n')
}

async function zipStems(stemsDir: string, outZip: string): Promise<boolean> {
  const res = spawnSync('zip', ['-r', '-q', outZip, path.basename(stemsDir)], {
    cwd: path.dirname(stemsDir),
  })
  return res.status === 0
}

/** Has this item's current content already been bundled? */
export async function isBundleCurrent(beat: BeatSource): Promise<boolean> {
  const s = await readBeatstarsState(beat.dir)
  return !!s.catalogHash && s.catalogHash === itemHash(beat)
}

export async function runBeatstars(
  catalog: Catalog,
  opts: { out?: string; only?: string } = {},
): Promise<void> {
  // License copy comes from the CMS global when the DB is reachable, so the
  // BeatStars checklist and the storefront never drift. Fallback text otherwise.
  let terms = TERMS_FALLBACK
  let generalNote: string | undefined
  try {
    const { getPayload } = await import('payload')
    const config = (await import('../../src/payload.config')).default
    const payload = await getPayload({ config })
    const global = await payload.findGlobal({ slug: 'beat-licenses', depth: 0 })
    const rows = (global as unknown as { tiers?: { type: string; usageLimits?: string; terms?: string }[] }).tiers
    if (rows?.length) {
      terms = Object.fromEntries(rows.map((r) => [r.type, r.terms || r.usageLimits || TERMS_FALLBACK[r.type]]))
    }
    generalNote = (global as unknown as { generalNote?: string }).generalNote
  } catch (err) {
    console.warn(`  (license copy from catalog defaults: ${(err as Error).message.split('\n')[0]})`)
  }

  const outRoot = slugOut(catalog, opts.out)
  const beats = opts.only ? catalog.beats.filter((b) => b.slug === opts.only) : catalog.beats
  const packs = opts.only ? catalog.packs.filter((p) => p.slug === opts.only) : catalog.packs

  for (const beat of beats) {
    const dest = path.join(outRoot, 'beats', beat.slug)
    await mkdir(dest, { recursive: true })
    if (beat.preview) await copy(beat.preview.path, dest, 'tagged.mp3')
    if (beat.master) await copy(beat.master.path, dest, 'master.wav')
    if (beat.cleanMp3) await copy(beat.cleanMp3.path, dest, 'clean.mp3')
    if (beat.cover) await copy(beat.cover.path, dest, `cover${path.extname(beat.cover.name)}`)
    let zipped = false
    if (beat.stems.length) zipped = await zipStems(path.join(beat.dir, 'stems'), path.join(dest, 'stems.zip'))
    let checklist = checklistBeat(beat, catalog, terms)
    if (beat.stems.length && !zipped) {
      checklist += '\n> `zip` unavailable — upload the `stems/` folder manually\n'
    }
    await writeFile(path.join(dest, 'UPLOAD.md'), checklist, 'utf8')
    await writeBeatstarsState(beat.dir, { catalogHash: itemHash(beat), bundledAt: new Date().toISOString(), outDir: dest })
    console.log(`  + ${beat.slug} → ${dest}`)
  }

  for (const pack of packs) {
    const dest = path.join(outRoot, 'packs', pack.slug)
    await mkdir(dest, { recursive: true })
    if (pack.archive) await copy(pack.archive.path, dest, 'pack.zip')
    if (pack.cover) await copy(pack.cover.path, dest, `cover${path.extname(pack.cover.name)}`)
    await writeFile(path.join(dest, 'UPLOAD.md'), checklistPack(pack, { ...terms, ...(generalNote ? { generalNote } : {}) }), 'utf8')
    await writeBeatstarsState(pack.dir, { catalogHash: itemHash(pack), bundledAt: new Date().toISOString(), outDir: dest })
    console.log(`  + ${pack.slug} → ${dest}`)
  }

  console.log(`\nBeatStars bundles ready under ${outRoot}`)
}
