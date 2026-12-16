import './env'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

const payload = await getPayload({ config })

for (const collection of ['beats', 'sample-packs', 'beat-audio'] as const) {
  const n = await payload.count({ collection })
  console.log(`${collection}: ok, docs=${n.totalDocs}`)
}
const g = await payload.findGlobal({ slug: 'beat-licenses' })
console.log('beat-licenses global: ok, tiers=', (g as unknown as Record<string, unknown>).tiers)
process.exit(0)
