import './env'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

/**
 * Adds a "LBDLUXE Beats" card to the links profile (links.lbdluxe.com) so the
 * store is discoverable alongside the other channels. Idempotent: matches on
 * the beats URL and updates the existing card if present.
 *
 *   pnpm beats:link   (or: npx tsx scripts/beats/seed-profile-link.ts)
 */
const BEATS_URL = 'https://beats.lbdluxe.com/'

const payload = await getPayload({ config })

const existing = await payload.find({
  collection: 'profile-links',
  where: { url: { equals: BEATS_URL } },
  limit: 1,
  draft: true,
})

const data = {
  title: 'LBDLUXE Beats',
  url: BEATS_URL,
  linkType: 'lg' as const,
  iconSet: 'lucide' as const,
  iconName: 'Music',
  hexColor: '#FFFFFF',
  order: 3,
  _status: 'published' as const,
}

if (existing.docs[0]) {
  await payload.update({
    collection: 'profile-links',
    id: existing.docs[0].id,
    data,
    draft: false,
    // The revalidate hooks call next/cache, which has no store in a CLI run.
    context: { disableRevalidate: true },
  })
  console.log(`updated profile-link #${existing.docs[0].id} → ${BEATS_URL}`)
} else {
  const created = await payload.create({
    collection: 'profile-links',
    data,
    draft: false,
    context: { disableRevalidate: true },
  })
  console.log(`created profile-link #${created.id} → ${BEATS_URL}`)
}
process.exit(0)
