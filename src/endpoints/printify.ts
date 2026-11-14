import type { Endpoint, PayloadRequest } from 'payload'

import { syncPrintifyCatalog } from '@/lib/printify-sync'

function isAuthorized(req: PayloadRequest): boolean {
  const secret = process.env.PRINTIFY_SYNC_SECRET
  return Boolean(secret) && req.headers.get('x-sync-secret') === secret
}

/** Runs a full Printify sync. Called manually with the secret. */
export const printifySyncEndpoint: Endpoint = {
  path: '/printify/sync',
  method: 'post',
  handler: async (req) => {
    if (!isAuthorized(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
    const summary = await syncPrintifyCatalog(req.payload)
    return Response.json(summary)
  },
}

/**
 * Called every few minutes by the API's cron trigger. Runs the daily sync once
 * per UTC day after midnight, and any drop time that has passed since the last run.
 */
export const printifySyncDueEndpoint: Endpoint = {
  path: '/printify/sync-due',
  method: 'post',
  handler: async (req) => {
    if (!isAuthorized(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

    const settings = await req.payload.findGlobal({ slug: 'merch-settings', depth: 0, overrideAccess: true })
    const now = new Date()
    const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    const lastDaily = settings.lastMidnightSync ? new Date(settings.lastMidnightSync).getTime() : 0

    const dailyDue = now.getTime() >= startOfToday && lastDaily < startOfToday
    const dueDrops = (settings.dropTimes ?? []).filter(
      (drop) => !drop.synced && new Date(drop.at).getTime() <= now.getTime(),
    )

    if (!dailyDue && dueDrops.length === 0) {
      return Response.json({ ran: false })
    }

    const summary = await syncPrintifyCatalog(req.payload)

    const dueIds = new Set(dueDrops.map((drop) => drop.id))
    await req.payload.updateGlobal({
      slug: 'merch-settings',
      overrideAccess: true,
      data: {
        ...(dailyDue ? { lastMidnightSync: now.toISOString() } : {}),
        dropTimes: (settings.dropTimes ?? []).map((drop) =>
          drop.id && dueIds.has(drop.id) ? { ...drop, synced: true } : drop,
        ),
      },
    })

    return Response.json({ ran: true, daily: dailyDue, drops: dueDrops.length, summary })
  },
}
