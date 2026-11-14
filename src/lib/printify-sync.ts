import type { Payload } from 'payload'

import { listPrintifyProducts, type PrintifyProduct } from './printify'

type Id = number

export interface PrintifySyncSummary {
  products: number
  variants: number
  skipped: number
  imagesUploaded: number
}

/**
 * Mirrors the Printify shop into the ecommerce collections. Products are
 * created as drafts so nothing reaches the shop until someone publishes it.
 * Matching is by Printify IDs, so re-running the sync updates in place.
 */
export async function syncPrintifyCatalog(payload: Payload): Promise<PrintifySyncSummary> {
  const summary: PrintifySyncSummary = { products: 0, variants: 0, skipped: 0, imagesUploaded: 0 }
  const optionCache = new Map<string, Id>()
  const typeCache = new Map<string, Id>()

  const products = await listPrintifyProducts()
  for (const product of products) {
    if (!product.visible) {
      summary.skipped++
      continue
    }
    const result = await syncProduct(payload, product, typeCache, optionCache)
    summary.products++
    summary.variants += result.variants
    summary.imagesUploaded += result.imagesUploaded
  }
  return summary
}

async function syncProduct(
  payload: Payload,
  product: PrintifyProduct,
  typeCache: Map<string, Id>,
  optionCache: Map<string, Id>,
) {
  const typeIds: Id[] = []
  const optionIdByValueId = new Map<number, Id>()

  for (const option of product.options) {
    const typeId = await ensureVariantType(payload, option.type, option.name, typeCache)
    if (!typeIds.includes(typeId)) typeIds.push(typeId)
    for (const value of option.values) {
      const optionId = await ensureVariantOption(payload, typeId, value.title, optionCache)
      optionIdByValueId.set(value.id, optionId)
    }
  }

  const existing = await payload.find({
    collection: 'products',
    where: { printifyProductId: { equals: product.id } },
    limit: 1,
    draft: true,
  })

  let productId: Id
  let imagesUploaded = 0

  if (existing.docs[0]) {
    productId = existing.docs[0].id
    await payload.update({
      collection: 'products',
      id: productId,
      data: { title: product.title, enableVariants: true, variantTypes: typeIds },
      draft: true,
    })
  } else {
    const created = await payload.create({
      collection: 'products',
      data: {
        title: product.title,
        slug: slugFor(product),
        printifyProductId: product.id,
        enableVariants: true,
        variantTypes: typeIds,
        gallery: [],
      },
      draft: true,
    })
    productId = created.id
    const gallery = await uploadGallery(payload, product)
    imagesUploaded = gallery.length
    if (gallery.length) {
      await payload.update({
        collection: 'products',
        id: productId,
        data: { gallery: gallery.map((mediaId) => ({ image: mediaId })) },
        draft: true,
      })
    }
  }

  let variants = 0
  for (const variant of product.variants) {
    if (!variant.is_enabled) continue
    const options = variant.options
      .map((valueId) => optionIdByValueId.get(valueId))
      .filter((id): id is Id => id !== undefined)

    const data = {
      _status: 'published' as const,
      product: productId,
      options,
      priceInUSDEnabled: true,
      priceInUSD: variant.price,
      inventory: variant.is_available ? 9999 : 0,
      printifyVariantId: variant.id,
    }

    const found = await payload.find({
      collection: 'variants',
      where: { printifyVariantId: { equals: variant.id } },
      limit: 1,
      draft: true,
    })
    if (found.docs[0]) {
      await payload.update({ collection: 'variants', id: found.docs[0].id, data, draft: false })
    } else {
      await payload.create({ collection: 'variants', data, draft: false })
    }
    variants++
  }

  return { variants, imagesUploaded }
}

async function ensureVariantType(
  payload: Payload,
  name: string,
  label: string,
  cache: Map<string, Id>,
): Promise<Id> {
  const cached = cache.get(name)
  if (cached !== undefined) return cached
  const found = await payload.find({
    collection: 'variantTypes',
    where: { name: { equals: name } },
    limit: 1,
  })
  const id = found.docs[0]?.id ?? (await payload.create({ collection: 'variantTypes', data: { name, label } })).id
  cache.set(name, id)
  return id
}

async function ensureVariantOption(
  payload: Payload,
  variantType: Id,
  title: string,
  cache: Map<string, Id>,
): Promise<Id> {
  const value = slugify(title)
  const key = `${variantType}:${value}`
  const cached = cache.get(key)
  if (cached !== undefined) return cached
  const found = await payload.find({
    collection: 'variantOptions',
    where: { and: [{ variantType: { equals: variantType } }, { value: { equals: value } }] },
    limit: 1,
  })
  const id =
    found.docs[0]?.id ??
    (await payload.create({ collection: 'variantOptions', data: { variantType, label: title, value } })).id
  cache.set(key, id)
  return id
}

async function uploadGallery(payload: Payload, product: PrintifyProduct): Promise<Id[]> {
  const ids: Id[] = []
  for (const [index, image] of product.images.slice(0, 9).entries()) {
    try {
      const res = await fetch(image.src)
      if (!res.ok) continue
      const mimetype = res.headers.get('content-type') ?? 'image/jpeg'
      const data = Buffer.from(await res.arrayBuffer())
      const ext = mimetype.split('/')[1]?.split(';')[0] ?? 'jpg'
      const media = await payload.create({
        collection: 'media',
        data: { alt: product.title },
        file: { data, mimetype, name: `${product.id}-${index}.${ext}`, size: data.byteLength },
      })
      ids.push(media.id)
    } catch {
      // A single bad image shouldn't stop the product from syncing.
    }
  }
  return ids
}

function slugFor(product: PrintifyProduct): string {
  return `${slugify(product.title)}-${product.id.slice(-6)}`
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
