/**
 * The license tiers LBDLUXE beats are sold in, shared by the Beats
 * collection and the BeatLicenses global so the select values can never
 * drift apart. One Polar product (and checkout link) per tier per beat.
 */
export const LICENSE_TIER_OPTIONS = [
  { label: 'MP3 Lease', value: 'mp3-lease' },
  { label: 'WAV Lease', value: 'wav-lease' },
  { label: 'Trackout Lease (stems)', value: 'trackout' },
  { label: 'Unlimited Lease', value: 'unlimited' },
  { label: 'Exclusive Rights', value: 'exclusive' },
] as const

export type LicenseTierType = (typeof LICENSE_TIER_OPTIONS)[number]['value']

export const BEAT_GENRE_OPTIONS = [
  'trap',
  'drill',
  'hip-hop',
  'rnb',
  'afrobeats',
  'plugg',
  'rage',
  'lo-fi',
  'pop',
  'ambient',
  'other',
] as const

export const BEAT_MOOD_OPTIONS = [
  'dark',
  'melodic',
  'energetic',
  'hype',
  'chill',
  'dreamy',
  'sad',
  'aggressive',
  'romantic',
  'hard',
] as const

export const MUSICAL_KEY_OPTIONS = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B',
  'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm',
] as const
