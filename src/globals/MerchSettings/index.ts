import type { GlobalConfig } from 'payload'

import { requireRoles } from '@/access/roles'

export const MerchSettings: GlobalConfig = {
  slug: 'merch-settings',
  label: 'Merch Sync Schedule',
  access: {
    read: requireRoles(['user']),
    update: requireRoles(['user']),
  },
  admin: {
    group: 'Shop',
    description:
      'The catalog syncs from Printify every day at 00:00 UTC. Add drop times below to sync at those moments too.',
  },
  fields: [
    {
      name: 'lastMidnightSync',
      type: 'date',
      label: 'Last Daily Sync',
      admin: {
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime' },
      },
    },
    {
      name: 'dropTimes',
      type: 'array',
      label: 'Drop Times',
      admin: {
        description: 'Each time runs one sync after it passes, then is marked as synced.',
      },
      fields: [
        {
          name: 'at',
          type: 'date',
          required: true,
          label: 'Sync At',
          admin: {
            date: { pickerAppearance: 'dayAndTime' },
          },
        },
        {
          name: 'synced',
          type: 'checkbox',
          defaultValue: false,
          admin: {
            readOnly: true,
          },
        },
      ],
    },
  ],
}
