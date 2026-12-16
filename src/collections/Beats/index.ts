import type { CollectionConfig } from 'payload'

import { requireRoles } from '@/access/roles'
import { triggerWebhookAfterChange, triggerWebhookAfterDelete } from '@/hooks/triggerWebhooks'
import { logAuditAfterChange, logAuditAfterDelete } from '@/hooks/logAuditEvent'
import { revalidateBeats, revalidateDelete } from './hooks/revalidateBeats'
import {
  BEAT_GENRE_OPTIONS,
  BEAT_MOOD_OPTIONS,
  LICENSE_TIER_OPTIONS,
  MUSICAL_KEY_OPTIONS,
} from './tiers'
import { slugField } from 'payload'

/**
 * The beats catalog sold on beats.lbdluxe.com.
 *
 * Single source of truth is the local master catalog
 * (~/Beats/lbdluxe-catalog) — `scripts/beats/sync.ts` upserts these docs
 * along with the Polar products, and fills `polarProductId` /
 * `polarCheckoutLink` per license row. Hand-editing is fine for copy
 * (descriptions, terms); the sync only overwrites what the catalog declares.
 *
 * Files a buyer receives (clean WAV, stems) live in Polar, not the CMS.
 */
export const Beats: CollectionConfig = {
  slug: 'beats',
  access: {
    create: requireRoles(['user']),
    read: () => true,
    update: requireRoles(['user']),
    delete: requireRoles(['user']),
  },
  admin: {
    defaultColumns: ['title', 'bpm', 'musicalKey', 'featured', 'updatedAt'],
    useAsTitle: 'title',
    group: 'Beats',
    description:
      'Instrumentals sold on beats.lbdluxe.com. Managed by the beats sync script from the local catalog.',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      label: 'Beat Title',
    },
    {
      name: 'shortDescription',
      type: 'textarea',
      label: 'Short Description',
    },
    {
      name: 'description',
      type: 'richText',
      label: 'Full Description',
    },
    {
      name: 'coverImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Cover Art',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'previewAudio',
      type: 'upload',
      relationTo: 'beat-audio',
      label: 'Preview (tagged)',
      admin: {
        position: 'sidebar',
        description: 'Voice-tagged MP3 streamed by the storefront player.',
      },
    },
    {
      name: 'durationSec',
      type: 'number',
      min: 0,
      label: 'Duration (seconds)',
      admin: {
        position: 'sidebar',
        description: 'Filled by the sync script from the preview file.',
      },
    },
    {
      name: 'bpm',
      type: 'number',
      min: 40,
      max: 220,
      label: 'BPM',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'musicalKey',
      type: 'select',
      options: [...MUSICAL_KEY_OPTIONS],
      label: 'Musical Key',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'genres',
      type: 'select',
      hasMany: true,
      options: [...BEAT_GENRE_OPTIONS],
      label: 'Genres',
    },
    {
      name: 'moods',
      type: 'select',
      hasMany: true,
      options: [...BEAT_MOOD_OPTIONS],
      label: 'Moods',
    },
    {
      name: 'licenses',
      type: 'array',
      label: 'License Tiers',
      admin: {
        initCollapsed: true,
        description:
          'One row per tier that is for sale. The sync script creates the Polar product and fills the link.',
      },
      fields: [
        {
          name: 'type',
          type: 'select',
          required: true,
          options: [...LICENSE_TIER_OPTIONS],
          label: 'Tier',
        },
        {
          name: 'label',
          type: 'text',
          label: 'Display Label',
          admin: {
            description: 'Optional override, e.g. "Stems Lease". Defaults to the tier name.',
          },
        },
        {
          name: 'price',
          type: 'number',
          required: true,
          min: 0,
          label: 'Price',
        },
        {
          name: 'currency',
          type: 'select',
          required: true,
          defaultValue: 'USD',
          options: [
            { label: 'USD ($)', value: 'USD' },
            { label: 'EUR (€)', value: 'EUR' },
            { label: 'GBP (£)', value: 'GBP' },
          ],
        },
        {
          name: 'includes',
          type: 'text',
          label: 'Includes',
          admin: {
            description: 'What the buyer downloads, e.g. "Tagged MP3 · 320kbps".',
          },
        },
        {
          name: 'usageLimits',
          type: 'textarea',
          label: 'Usage Limits',
          admin: {
            description: 'Short per-line limits, e.g. "100k streams · 1 music video".',
          },
        },
        {
          name: 'polarProductId',
          type: 'text',
          label: 'Polar Product ID',
          admin: {
            readOnly: true,
            description: 'Set by the sync script.',
          },
        },
        {
          name: 'polarCheckoutLink',
          type: 'text',
          label: 'Polar Checkout Link',
          admin: {
            readOnly: true,
            description: 'Set by the sync script. The Buy button is disabled while empty.',
          },
        },
        {
          name: 'active',
          type: 'checkbox',
          defaultValue: true,
          label: 'Active',
          admin: {
            description: 'Uncheck to hide a tier (e.g. exclusive sold).',
          },
        },
      ],
    },
    {
      name: 'exclusiveAvailable',
      type: 'checkbox',
      defaultValue: true,
      label: 'Exclusive Available',
      admin: {
        position: 'sidebar',
        description:
          'Uncheck once the exclusive is sold. The storefront hides the exclusive tier.',
      },
    },
    {
      name: 'beatstarsUrl',
      type: 'text',
      label: 'BeatStars URL',
      admin: {
        position: 'sidebar',
        description: 'Optional "also on BeatStars" outbound link for this beat.',
      },
    },
    {
      name: 'badge',
      type: 'text',
      label: 'Badge',
      admin: {
        description: 'Optional badge shown on the row/card, e.g. "New".',
      },
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
      label: 'Featured',
      admin: {
        position: 'sidebar',
        description: 'Featured beats sort first on the catalog.',
      },
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
      label: 'Display Order',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'catalogHash',
      type: 'text',
      label: 'Catalog Hash',
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'Content hash of the source catalog files, written by the sync script.',
      },
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
        position: 'sidebar',
      },
      hooks: {
        beforeChange: [
          ({ siblingData, value }) => {
            if (siblingData._status === 'published' && !value) {
              return new Date()
            }
            return value
          },
        ],
      },
    },
    slugField(),
  ],
  hooks: {
    afterChange: [revalidateBeats, triggerWebhookAfterChange, logAuditAfterChange],
    afterDelete: [revalidateDelete, triggerWebhookAfterDelete, logAuditAfterDelete],
  },
  versions: {
    drafts: {
      schedulePublish: true,
      validate: true,
    },
    maxPerDoc: 50,
  },
}
