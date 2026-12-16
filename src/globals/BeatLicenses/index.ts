import type { GlobalConfig } from 'payload'

import { requireRoles } from '@/access/roles'
import { LICENSE_TIER_OPTIONS } from '@/collections/Beats/tiers'

/**
 * Canonical license terms per beat tier. Written once here instead of per
 * beat: the storefront renders it under the license table, and the beats
 * sync script stamps the same text into the BeatStars upload checklists so
 * every channel sells identical terms.
 */
export const BeatLicenses: GlobalConfig = {
  slug: 'beat-licenses',
  label: 'Beat License Terms',
  access: {
    read: () => true,
    update: requireRoles(['user']),
  },
  admin: {
    group: 'Beats',
    description:
      'Default tier names, prices and terms used across the beats store and the BeatStars upload sheets.',
  },
  fields: [
    {
      name: 'tiers',
      type: 'array',
      label: 'License Tiers',
      admin: {
        description: 'One row per tier type. Drives the storefront terms accordion.',
      },
      fields: [
        {
          name: 'type',
          type: 'select',
          required: true,
          unique: true,
          options: [...LICENSE_TIER_OPTIONS],
          label: 'Tier',
        },
        {
          name: 'label',
          type: 'text',
          label: 'Display Label',
        },
        {
          name: 'defaultPrice',
          type: 'number',
          min: 0,
          label: 'Default Price (USD)',
          admin: {
            description: 'Used by the sync script when a beat does not override the price.',
          },
        },
        {
          name: 'includes',
          type: 'text',
          label: 'Includes',
        },
        {
          name: 'usageLimits',
          type: 'textarea',
          label: 'Usage Limits',
        },
        {
          name: 'terms',
          type: 'textarea',
          label: 'Full Terms',
          admin: {
            description: 'Shown on the licensing section of the storefront.',
          },
        },
      ],
    },
    {
      name: 'generalNote',
      type: 'textarea',
      label: 'General Note',
      admin: {
        description: 'Rendered below the terms table (credits, delivery, refunds…).',
      },
    },
  ],
}
