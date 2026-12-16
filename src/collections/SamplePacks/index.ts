import type { CollectionConfig } from 'payload'

import { requireRoles } from '@/access/roles'
import { triggerWebhookAfterChange, triggerWebhookAfterDelete } from '@/hooks/triggerWebhooks'
import { logAuditAfterChange, logAuditAfterDelete } from '@/hooks/logAuditEvent'
import { revalidateSamplePacks, revalidateDelete } from './hooks/revalidateSamplePacks'
import { slugField } from 'payload'

/**
 * Sample packs / sound kits sold on beats.lbdluxe.com. Same shape of deal as
 * a beat license: a single Polar product carries the (zipped) files and
 * delivery; the CMS doc is the storefront listing.
 */
export const SamplePacks: CollectionConfig = {
  slug: 'sample-packs',
  access: {
    create: requireRoles(['user']),
    read: () => true,
    update: requireRoles(['user']),
    delete: requireRoles(['user']),
  },
  admin: {
    defaultColumns: ['title', 'price', 'featured', 'updatedAt'],
    useAsTitle: 'title',
    group: 'Beats',
    description:
      'Sound kits sold on beats.lbdluxe.com. Managed by the beats sync script from the local catalog.',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      label: 'Pack Title',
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
      label: 'Preview Mix',
      admin: {
        position: 'sidebar',
        description: 'Optional preview loop for the pack.',
      },
    },
    {
      name: 'fileCount',
      type: 'number',
      min: 0,
      label: 'File Count',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'totalSamples',
      type: 'number',
      min: 0,
      label: 'Total Samples',
      admin: {
        position: 'sidebar',
        description: 'Display number shown on the card.',
      },
    },
    {
      name: 'formats',
      type: 'text',
      label: 'Formats',
      defaultValue: '24-bit WAV',
      admin: {
        description: 'e.g. "24-bit WAV · AIFF · Rex".',
      },
    },
    {
      name: 'price',
      type: 'number',
      required: true,
      min: 0,
      label: 'Price',
      admin: {
        position: 'sidebar',
        description: 'Display price. Charged via the Polar checkout link.',
      },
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
      label: 'Currency',
      admin: {
        position: 'sidebar',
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
      name: 'beatstarsUrl',
      type: 'text',
      label: 'BeatStars URL',
      admin: {
        position: 'sidebar',
        description: 'Optional "also on BeatStars" outbound link for this pack.',
      },
    },
    {
      name: 'badge',
      type: 'text',
      label: 'Badge',
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
      label: 'Featured',
      admin: {
        position: 'sidebar',
        description: 'Featured packs sort first on the catalog.',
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
    afterChange: [revalidateSamplePacks, triggerWebhookAfterChange, logAuditAfterChange],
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
