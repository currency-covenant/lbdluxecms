import type { GlobalConfig } from 'payload'

import { requireRoles } from '@/access/roles'

export const Lifewave: GlobalConfig = {
  slug: 'lifewave',
  label: 'LifeWave Settings',
  access: {
    read: () => true,
    update: requireRoles(['user']),
  },
  admin: {
    group: 'Shop',
  },
  fields: [
    {
      name: 'promoCode',
      type: 'text',
      label: 'Promo Code',
      admin: {
        description: 'Shown above the LifeWave products. Leave empty to hide it.',
      },
    },
  ],
}
