import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidateTag } from 'next/cache'

/** Purges the cache when running inside Next; scripts have no cache store. */
function purge(payload: { logger: { info: (msg: string) => void } }) {
  payload.logger.info('Revalidating lifewave-products')
  try {
    revalidateTag('lifewave-products')
  } catch {
    // Outside a Next request (e.g. seed scripts) there is nothing to purge.
  }
}

export const revalidateLifewaveProducts: CollectionAfterChangeHook = ({ req: { payload } }) => {
  purge(payload)
}

export const revalidateLifewaveDelete: CollectionAfterDeleteHook = ({ req: { payload } }) => {
  purge(payload)
}
