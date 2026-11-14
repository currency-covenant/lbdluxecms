import type { Payload } from 'payload'

import { printifyFetch } from './printify'

type Relation<T> = number | T

interface OrderItem {
  product?: Relation<{ id: number; printifyProductId?: string | null }> | null
  variant?: Relation<{ id: number; printifyVariantId?: number | null; product?: Relation<{ id: number; printifyProductId?: string | null }> | null }> | null
  quantity?: number | null
}

/**
 * Sends a paid order to Printify and holds it for production. The Printify
 * order ID is stored on the order, so a retry never creates a second one.
 */
export async function submitOrderToPrintify(payload: Payload, orderId: number): Promise<string> {
  const order = await payload.findByID({
    collection: 'orders',
    id: orderId,
    depth: 3,
    overrideAccess: true,
  })
  if (order.printifyOrderId) return order.printifyOrderId

  const shopId = process.env.PRINTIFY_SHOP_ID
  if (!shopId) throw new Error('PRINTIFY_SHOP_ID is not set')

  const line_items = []
  for (const item of (order.items ?? []) as OrderItem[]) {
    const variant = typeof item.variant === 'object' ? item.variant : null
    if (!variant?.printifyVariantId) {
      throw new Error(`Order ${orderId} has an item without a Printify variant`)
    }
    const product =
      variant.product && typeof variant.product === 'object' ? variant.product : null
    const printifyProductId = product?.printifyProductId
    if (!printifyProductId) {
      throw new Error(`Order ${orderId} has a variant without a Printify product`)
    }
    line_items.push({
      product_id: printifyProductId,
      variant_id: Number(variant.printifyVariantId),
      quantity: item.quantity ?? 1,
    })
  }

  const address = order.shippingAddress
  if (!address?.addressLine1 || !address.country) {
    throw new Error(`Order ${orderId} has no shipping address`)
  }

  const created = await printifyFetch(`/shops/${shopId}/orders.json`, {
    method: 'POST',
    body: JSON.stringify({
      external_id: String(order.id),
      label: `LBDLUXE-${order.id}`,
      line_items,
      shipping_method: 1,
      send_shipping_notification: true,
      address_to: {
        first_name: address.firstName ?? '',
        last_name: address.lastName ?? '',
        email: order.customerEmail,
        phone: address.phone ?? '',
        country: address.country,
        region: address.state ?? '',
        address1: address.addressLine1,
        address2: address.addressLine2 ?? '',
        city: address.city ?? '',
        zip: address.postalCode ?? '',
      },
    }),
  })
  const { id: printifyOrderId } = (await created.json()) as { id: string }

  await printifyFetch(`/shops/${shopId}/orders/${printifyOrderId}/send_to_production.json`, {
    method: 'POST',
  })

  await payload.update({
    collection: 'orders',
    id: order.id,
    data: { printifyOrderId },
    overrideAccess: true,
  })

  return printifyOrderId
}
