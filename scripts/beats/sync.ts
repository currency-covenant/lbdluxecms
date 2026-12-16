/**
 * Beats catalog sync — the single source of truth lives in the local master
 * catalog (default ~/Beats/lbdluxe-catalog, override with BEATS_CATALOG_DIR).
 *
 *   pnpm beats:check                 validate + drift report (safe, no writes)
 *   pnpm beats:push                  Polar products/files + CMS docs (idempotent)
 *   pnpm beats:push -- --dry-run     show what would change
 *   pnpm beats:push -- --only=<slug> one item
 *   pnpm beats:beatstars             build the manual BeatStars upload bundles
 *
 * Env: POLAR_ACCESS_TOKEN (required for checkout links; org token, or set
 * POLAR_ORGANIZATION_ID with a user token), plus the usual Payload env —
 * scripts/beats/env.ts auto-loads this project's .env.
 */
import './env'

import { defaultCatalogDir, loadCatalog } from './catalog'
import { runPush, runCheck } from './push'
import { runBeatstars } from './beatstars'

async function main(): Promise<void> {
  const [cmd = 'check', ...rest] = process.argv.slice(2)
  const flags = new Set(rest.filter((r) => r.startsWith('--')))
  const flagValue = (name: string): string | undefined => {
    const hit = rest.find((r) => r.startsWith(`--${name}=`))
    return hit ? hit.slice(name.length + 3) : undefined
  }
  const dir = flagValue('dir') || defaultCatalogDir()
  const only = flagValue('only')
  const dryRun = flags.has('--dry-run')

  const catalog = await loadCatalog(dir)

  if (cmd === 'check') {
    const problems = await runCheck(catalog)
    process.exitCode = problems > 0 ? 1 : 0
    return
  }

  // check never needs the DB; a dry run must not connect either.
  const connect = cmd === 'push' && !dryRun
  if (cmd === 'beatstars') {
    await runBeatstars(catalog, { out: flagValue('out'), only })
    return
  }

  if (cmd === 'push') {
    if (!process.env.POLAR_ACCESS_TOKEN && !dryRun) {
      console.warn('POLAR_ACCESS_TOKEN is not set — items will be pushed to the CMS without checkout links.')
    }
    const { getPayload } = await import('payload')
    const config = (await import('../../src/payload.config')).default
    const payload = connect ? await getPayload({ config }) : (null as never)
    await runPush(payload, catalog, { dryRun, only })
    return
  }

  if (cmd === 'beatstars') {
    await runBeatstars(catalog, { out: flagValue('out'), only })
    return
  }

  console.error(`unknown command: ${cmd} (expected check | push | beatstars)`)
  process.exitCode = 2
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
