import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidateTag } from 'next/cache'

export const revalidateSamplePacks: CollectionAfterChangeHook = ({
  doc,
  req: { payload },
}) => {
  if (doc._status === 'published') {
    payload.logger.info('Revalidating sample-packs')
    revalidateTag('sample-packs')
  }
}

export const revalidateDelete: CollectionAfterDeleteHook = ({ doc, req: { payload } }) => {
  payload.logger.info('Revalidating sample-packs')
  revalidateTag('sample-packs')
}
