import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { createPolar } from '@polar-sh/sdk/2026-10'

import type { CatalogFile } from './catalog'

/**
 * Thin wrapper over the Polar API for what `sync push` needs:
 * one-time products, digital file delivery (downloadables benefit) and a
 * shareable checkout link per product.
 *
 * Flow per file:  files.create (declare parts) → PUT slices to the returned
 * presigned URLs → files.uploaded(id, etags) → file id goes on the benefit.
 */

const MAX_SINGLE_PART = 250 * 1024 * 1024 // above this, split into 100 MB parts
const CHUNK = 100 * 1024 * 1024

type PolarClient = ReturnType<typeof createPolar>

export interface PolarProductSpec {
  /** Stable human name, e.g. "Midnight Drive — WAV Lease". */
  name: string
  description?: string
  price: number
  currency: string
  files: CatalogFile[]
  metadata?: Record<string, string | number | boolean>
}

export interface PolarProductResult {
  productId: string
  benefitId: string
  checkoutLinkId: string
  checkoutUrl: string
  files: Record<string, { fileId: string; sha256: string }>
}

export function createPolarClient(): PolarClient {
  const accessToken = process.env.POLAR_ACCESS_TOKEN
  if (!accessToken) {
    throw new Error('POLAR_ACCESS_TOKEN is not set (Polar dashboard → Settings → Developers)')
  }
  return createPolar({ accessToken })
}

function organizationId(): string | undefined {
  return process.env.POLAR_ORGANIZATION_ID || undefined
}

function toCents(price: number): number {
  return Math.round(price * 100)
}

async function uploadFileToPolar(client: PolarClient, file: CatalogFile): Promise<string> {
  const buf = await readFile(file.path)
  const size = buf.length

  const ranges: { start: number; end: number }[] = []
  if (size <= MAX_SINGLE_PART) {
    ranges.push({ start: 0, end: Math.max(size - 1, 0) })
  } else {
    for (let start = 0; start < size; start += CHUNK) {
      ranges.push({ start, end: Math.min(start + CHUNK, size) - 1 })
    }
  }

  const parts = ranges.map((r, i) => ({
    number: i + 1,
    chunk_start: r.start,
    chunk_end: r.end,
    checksum_sha256_base64: createHash('sha256').update(buf.subarray(r.start, r.end + 1)).digest('base64'),
  }))

  const created = await client.files.create({
    name: file.name,
    mime_type: file.mimeType,
    size,
    checksum_sha256_base64:
      parts.length === 1 ? parts[0].checksum_sha256_base64 : undefined,
    service: 'downloadable',
    upload: { parts },
    ...(organizationId() ? { organization_id: organizationId()! } : {}),
  } as never)

  const completedParts: { number: number; checksum_etag: string; checksum_sha256_base64: string | null }[] = []
  for (const [i, plan] of (created.upload?.parts ?? []).entries()) {
    const range = ranges[i] ?? { start: 0, end: size - 1 }
    const body = buf.subarray(range.start, range.end + 1)
    const res = await fetch(plan.url, {
      method: 'PUT',
      body,
      headers: plan.headers ?? undefined,
    })
    if (!res.ok) {
      throw new Error(`Polar upload failed for ${file.name} part ${plan.number}: ${res.status}`)
    }
    const etag = res.headers.get('etag') ?? ''
    completedParts.push({
      number: plan.number,
      checksum_etag: etag.replace(/^"|"$/g, ''),
      checksum_sha256_base64: parts[i]?.checksum_sha256_base64 ?? null,
    })
  }

  const finished = await client.files.uploaded(created.id, {
    id: created.id,
    path: created.path,
    parts: completedParts,
  })
  return finished.id
}

/**
 * Creates or updates the product, keeps exactly one downloadables benefit
 * carrying the current files, and guarantees a checkout link.
 * `existing` is the previous run's state for this tier (may be empty).
 */
export async function ensurePolarProduct(
  client: PolarClient,
  spec: PolarProductSpec,
  existing: {
    productId?: string
    benefitId?: string
    checkoutLinkId?: string
    checkoutUrl?: string
    files?: Record<string, { fileId: string; sha256: string }>
  },
  dryRun: boolean,
): Promise<PolarProductResult> {
  if (dryRun) {
    return {
      productId: existing.productId ?? '(dry-run)',
      benefitId: existing.benefitId ?? '(dry-run)',
      checkoutLinkId: existing.checkoutLinkId ?? '(dry-run)',
      checkoutUrl: existing.checkoutUrl ?? '(dry-run)',
      files: existing.files ?? {},
    }
  }

  const org = organizationId()
  let productId = existing.productId
  let product: { id: string } | null = null
  if (productId) {
    try {
      product = await client.products.get(productId)
    } catch {
      productId = undefined // stale id (deleted in the dashboard)
    }
  }

  if (!productId) {
    product = await client.products.create({
      name: spec.name,
      ...(spec.description ? { description: spec.description } : {}),
      prices: [{ amount_type: 'fixed', price_amount: toCents(spec.price), price_currency: spec.currency.toLowerCase() }],
      ...(org ? { organization_id: org } : {}),
      metadata: spec.metadata ?? {},
    } as never)
    productId = product.id
  } else {
    product = await client.products.update(productId, {
      name: spec.name,
      ...(spec.description ? { description: spec.description } : {}),
      prices: [{ amount_type: 'fixed', price_amount: toCents(spec.price), price_currency: spec.currency.toLowerCase() }],
      metadata: spec.metadata ?? {},
    } as never)
  }

  // Upload files whose hash changed; keep references for unchanged ones.
  const fileState: Record<string, { fileId: string; sha256: string }> = {}
  for (const file of spec.files) {
    const prev = existing.files?.[file.path]
    if (prev && prev.sha256 === file.sha256) {
      const { items } = await client.files.list({ ids: [prev.fileId] })
      if (items.some((f: { id: string }) => f.id === prev.fileId)) {
        fileState[file.path] = prev
        continue
      }
    }
    const fileId = await uploadFileToPolar(client, file)
    fileState[file.path] = { fileId, sha256: file.sha256 }
  }

  // One downloadables benefit per product, holding the current file set.
  let benefitId = existing.benefitId
  const wanted = Object.values(fileState).map((f) => f.fileId)
  let benefitOk = false
  if (benefitId) {
    try {
      await client.benefits.get(benefitId)
      const updated = await client.benefits.update(benefitId, {
        type: 'downloadables',
        description: spec.name,
        properties: { files: wanted },
      } as never)
      benefitOk = Boolean(updated)
    } catch {
      benefitOk = false
    }
  }
  if (!benefitOk) {
    const benefit = await client.benefits.create({
      type: 'downloadables',
      description: spec.name,
      properties: { files: wanted },
      ...(org ? { organization_id: org } : {}),
    } as never)
    benefitId = benefit.id
  }
  await client.products.updateBenefits(productId, { benefits: [benefitId!] } as never)

  // Checkout link — reuse if we still have it, else find by product, else create.
  let linkId = existing.checkoutLinkId
  let url: string | undefined
  if (linkId) {
    try {
      const link = await client.checkoutLinks.get(linkId)
      url = link.url
    } catch {
      linkId = undefined
    }
  }
  if (!linkId) {
    const { items: links } = await client.checkoutLinks.list({ product_id: productId })
    if (links.length > 0) {
      linkId = links[0].id
      url = links[0].url
    }
  }
  if (!linkId) {
    const link = await client.checkoutLinks.create({
      product_id: productId,
      label: spec.name,
      ...(org ? { organization_id: org } : {}),
    } as never)
    linkId = link.id
    url = link.url
  }

  return {
    productId,
    benefitId: benefitId!,
    checkoutLinkId: linkId!,
    checkoutUrl: url ?? '',
    files: fileState,
  }
}
