import type { CollectionConfig } from 'payload'

import { requireRoles } from '@/access/roles'
import { revalidateLifewaveProducts, revalidateLifewaveDelete } from './hooks/revalidateLifewaveProducts'

/**
 * LifeWave products shown in the shop as affiliate links. Each card opens the
 * product on the Brand Partner's replicated site, so nothing is stocked or
 * checked out here. The SKU builds the link, so it must match LifeWave's.
 */
export const LifewaveProducts: CollectionConfig = {
  slug: 'lifewave-products',
  access: {
    create: requireRoles(['user']),
    read: () => true,
    update: requireRoles(['user']),
    delete: requireRoles(['user']),
  },
  admin: {
    defaultColumns: ['title', 'sku', 'productLine', 'order', 'updatedAt'],
    useAsTitle: 'title',
    group: 'Shop',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      label: 'Product Title',
    },
    {
      name: 'sku',
      type: 'text',
      required: true,
      unique: true,
      label: 'LifeWave SKU',
      admin: {
        position: 'sidebar',
        description: 'The product code from the LifeWave product URL, e.g. 39000.022.009.',
      },
    },
    {
      name: 'productLine',
      type: 'text',
      label: 'Product Line',
      admin: {
        position: 'sidebar',
        description: 'Optional group label, e.g. "X39" or "Alavida".',
      },
    },
    {
      name: 'coverImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Cover Image',
      admin: {
        position: 'sidebar',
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
  ],
  hooks: {
    afterChange: [revalidateLifewaveProducts],
    afterDelete: [revalidateLifewaveDelete],
  },
}
