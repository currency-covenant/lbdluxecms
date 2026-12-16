import './env'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

const payload = await getPayload({ config })

// Delete the pipeline-check beat doc plus every orphan media/beat-audio doc
// its two runs produced (the first crashed after uploads but before the doc).
const beat = await payload.find({ collection: 'beats', where: { slug: { equals: 'pipeline-check' } }, draft: true })
for (const doc of beat.docs as any[]) {
  await payload.delete({ collection: 'beats', id: doc.id, context: { disableRevalidate: true } })
  console.log('deleted beat', doc.id)
}
for (const collection of ['beat-audio', 'media'] as const) {
  const orphans = await payload.find({
    collection,
    where: { filename: { like: 'pipeline-check' } },
    limit: 20,
  })
  for (const doc of orphans.docs as any[]) {
    await payload.delete({ collection, id: doc.id, context: { disableRevalidate: true } })
    console.log('deleted', collection, doc.id, doc.filename)
  }
}
const left = await payload.find({ collection: 'beats', draft: true, limit: 0 })
console.log('remaining beat docs (incl drafts):', left.totalDocs)
process.exit(0)
