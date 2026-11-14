import { getPayload } from 'payload'

import config from '../src/payload.config'
import { syncPrintifyCatalog } from '../src/lib/printify-sync'

const payload = await getPayload({ config })
const summary = await syncPrintifyCatalog(payload)
console.log(JSON.stringify(summary, null, 2))
process.exit(0)
