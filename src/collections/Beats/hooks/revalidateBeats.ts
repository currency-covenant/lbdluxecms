import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidateTag } from 'next/cache'

export const revalidateBeats: CollectionAfterChangeHook = ({
  doc,
  req: { payload },
}) => {
  if (doc._status === 'published') {
    payload.logger.info('Revalidating beats')
    revalidateTag('beats')
  }
}

export const revalidateDelete: CollectionAfterDeleteHook = ({ doc, req: { payload } }) => {
  payload.logger.info('Revalidating beats')
  revalidateTag('beats')
}
