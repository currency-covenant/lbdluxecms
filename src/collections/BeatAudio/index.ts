import type { CollectionConfig } from 'payload'

import { requireRoles } from '@/access/roles'
import { triggerWebhookAfterChange, triggerWebhookAfterDelete } from '@/hooks/triggerWebhooks'
import { logAuditAfterChange, logAuditAfterDelete } from '@/hooks/logAuditEvent'

/**
 * Audio files for the beats store: voice-tagged previews for the storefront
 * player. The purchasable masters (clean WAVs, stems, pack archives) are
 * delivered by Polar, never stored here.
 *
 * Separate from `media` because Media is image-centric (sharp sizes, focal
 * points) and audio uploads must skip that pipeline entirely.
 */
export const BeatAudio: CollectionConfig = {
  slug: 'beat-audio',
  access: {
    create: requireRoles(['user']),
    read: () => true,
    update: requireRoles(['user']),
    delete: requireRoles(['user']),
  },
  admin: {
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'kind', 'updatedAt'],
    group: 'Beats',
  },
  fields: [
    {
      name: 'kind',
      type: 'select',
      defaultValue: 'preview',
      label: 'Kind',
      admin: {
        position: 'sidebar',
        description: 'How the file is used. Only previews are streamed on the storefront.',
      },
      options: [
        { label: 'Preview (tagged)', value: 'preview' },
        { label: 'Pack preview', value: 'pack-preview' },
      ],
    },
    {
      name: 'alt',
      type: 'text',
      label: 'Alt / Notes',
    },
  ],
  hooks: {
    afterChange: [triggerWebhookAfterChange, logAuditAfterChange],
    afterDelete: [triggerWebhookAfterDelete, logAuditAfterDelete],
  },
  upload: {
    mimeTypes: ['audio/mpeg', 'audio/wav', 'audio/x-wav'],
  },
}
