import './env'
import { createRequire } from 'node:module'

const require = createRequire(process.cwd() + '/package.json')
// pg is a transitive dep (pnpm strict layout) — resolve it from the store.
const pgMod = require('/home/lbsudo/Code/personal/lbdluxecms/node_modules/.pnpm/pg@8.20.0/node_modules/pg') as {
  Client: new (c: unknown) => {
    connect(): Promise<void>
    query(q: string): Promise<{ rows: Record<string, unknown>[] }>
    end(): Promise<void>
  }
}
const { Client } = pgMod

const client = new Client({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } })
await client.connect()

const r = await client.query(`
  select table_name, column_name
  from information_schema.columns
  where table_schema = 'public'
    and table_name in (
      'digital_products_gallery', '_digital_products_v_version_gallery', '_pages_v_blocks_cta_links', 'beats_licenses',
      'beats_licenses', '_beats_v_version_licenses',
      'fitness_products_gallery', '_fitness_products_v_version_gallery', '_posts_v_version_populated_authors', '_beats_v_version_licenses'
    )
  order by table_name, ordinal_position
`)
const byTable: Record<string, string[]> = {}
for (const row of r.rows) {
  const t = String(row.table_name)
  ;(byTable[t] ??= []).push(String(row.column_name))
}
for (const [t, cols] of Object.entries(byTable)) console.log(t.padEnd(38), cols.join(', '))

process.exit(0)
