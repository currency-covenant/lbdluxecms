import './env'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

/**
 * Seeds the canonical beat license terms (beats.lbdluxe.com + BeatStars
 * checklists read this). Idempotent: overwrites the tier rows with this copy.
 * Edit freely in the CMS admin afterwards — beats:beatstars picks up changes.
 *
 *   pnpm beats:terms
 */
const tiers = [
  {
    type: 'mp3-lease' as const,
    label: 'MP3 Lease',
    defaultPrice: 29,
    includes: 'Tagged-off MP3 · 320kbps',
    usageLimits: '100k streams · 1 music video · non-exclusive',
    terms:
      'Untagged MP3 master. Up to 100,000 audio streams, 1 music video, non-profit performances. Not for exclusive resale. Beat remains for sale to others.',
  },
  {
    type: 'wav-lease' as const,
    label: 'WAV Lease',
    defaultPrice: 49,
    includes: 'MP3 + 24-bit WAV',
    usageLimits: '250k streams · 1 music video · non-exclusive',
    terms:
      'Untagged MP3 + 24-bit WAV master. Up to 250,000 audio streams, 1 music video, small live performances. Beat remains for sale to others.',
  },
  {
    type: 'trackout' as const,
    label: 'Trackout Lease',
    defaultPrice: 99,
    includes: 'MP3 + WAV + Stems (trackout)',
    usageLimits: '500k streams · 2 music videos · non-exclusive',
    terms:
      'Full trackout files plus MP3 and WAV. Up to 500,000 audio streams, 2 music videos. Beat remains for sale to others.',
  },
  {
    type: 'unlimited' as const,
    label: 'Unlimited Lease',
    defaultPrice: 199,
    includes: 'MP3 + WAV + Stems · unlimited usage',
    usageLimits: 'Unlimited streams · non-exclusive',
    terms:
      'All files, unlimited streams and performances. Non-exclusive — the producer keeps the rights and may sell an exclusive later.',
  },
  {
    type: 'exclusive' as const,
    label: 'Exclusive Rights',
    defaultPrice: 499,
    includes: 'All files · full rights transfer',
    usageLimits: 'Exclusive · removed from store on sale',
    terms:
      'One-time exclusive buyout: all files transfer, the beat is removed from the store, and prior non-exclusive leases stay valid. Producer retains the right to be credited and to include the work in their own portfolio.',
  },
]

const payload = await getPayload({ config })

await payload.updateGlobal({
  slug: 'beat-licenses',
  data: {
    tiers,
    generalNote:
      'All sales are instant digital downloads. Leases are royalty-free within their limits — no registration fees, no splits on streams. Credits ("Prod. LBDLUXE") appreciated and required on leases. Exclusive purchases include a signed agreement PDF by email.',
  },
})

console.log('beat-licenses global seeded with', tiers.length, 'tiers')
process.exit(0)
