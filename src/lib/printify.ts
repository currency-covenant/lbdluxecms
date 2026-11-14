const API_BASE = 'https://api.printify.com/v1'

export interface PrintifyOptionValue {
  id: number
  title: string
}

export interface PrintifyOption {
  name: string
  type: string
  values: PrintifyOptionValue[]
}

export interface PrintifyVariant {
  id: number
  title: string
  price: number
  is_enabled: boolean
  is_available: boolean
  options: number[]
}

export interface PrintifyImage {
  src: string
  variant_ids: number[]
  is_default: boolean
}

export interface PrintifyProduct {
  id: string
  title: string
  description: string
  visible: boolean
  options: PrintifyOption[]
  variants: PrintifyVariant[]
  images: PrintifyImage[]
}

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

export async function printifyFetch(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${requireEnv('PRINTIFY_API_TOKEN')}`,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  })
  if (!res.ok) {
    throw new Error(`Printify ${init?.method ?? 'GET'} ${path} failed: ${res.status} ${await res.text()}`)
  }
  return res
}

/** Every product in the configured shop, following Printify's pagination. */
export async function listPrintifyProducts(): Promise<PrintifyProduct[]> {
  const shopId = requireEnv('PRINTIFY_SHOP_ID')
  const products: PrintifyProduct[] = []
  for (let page = 1; ; page++) {
    const res = await printifyFetch(`/shops/${shopId}/products.json?page=${page}&limit=50`)
    const body = (await res.json()) as { data: PrintifyProduct[]; last_page: number }
    products.push(...body.data)
    if (page >= body.last_page) break
  }
  return products
}
