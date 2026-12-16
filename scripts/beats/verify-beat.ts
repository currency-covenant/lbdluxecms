import './env'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

const payload = await getPayload({ config })

const found = await payload.find({
  collection: 'beats',
  where: { slug: { equals: 'pipeline-check' } },
  draft: true,
  depth: 2,
  limit: 1,
})

const doc = found.docs[0] as any
if (!doc) {
  console.log('NO DOC — pipeline push failed to create the beat')
  process.exit(1)
}
console.log('doc id:', doc.id, '| status:', doc._status, '| title:', doc.title)
console.log('bpm:', doc.bpm, '| key:', doc.musicalKey, '| durationSec:', doc.durationSec)
console.log('preview url:', doc.previewAudio?.url)
console.log('cover url:', doc.coverImage?.url)
console.log('licenses:', doc.licenses?.length, '| catalogHash:', doc.catalogHash)

if (process.argv[2] === '--cleanup') {
  const audioId = typeof doc.previewAudio === 'object' ? doc.previewAudio?.id : doc.previewAudio
  const coverId = typeof doc.coverImage === 'object' ? doc.coverImage?.id : doc.coverImage
  await payload.delete({ collection: 'beats', id: doc.id, context: { disableRevalidate: true } })
  if (audioId) await payload.delete({ collection: 'beat-audio', id: audioId, context: { disableRevalidate: true } })
  if (coverId) await payload.delete({ collection: 'media', id: coverId, context: { disableRevalidate: true } })
  console.log('cleanup: beat + preview + cover deleted')
}
process.exit(0)
