import type { CollectionAfterChangeHook } from 'payload'

import { submitOrderToPrintify } from '@/lib/printify-orders'

/**
 * Runs once when an order is created after a successful payment. A failure is
 * logged rather than thrown, since the customer has already been charged.
 */
export const submitPrintifyAfterCreate: CollectionAfterChangeHook = async ({
  doc,
  operation,
  req,
}) => {
  if (operation !== 'create' || doc.status !== 'processing' || doc.printifyOrderId) {
    return doc
  }
  try {
    await submitOrderToPrintify(req.payload, doc.id)
  } catch (err) {
    req.payload.logger.error({ err, orderId: doc.id, msg: 'Printify order submission failed' })
  }
  return doc
}
