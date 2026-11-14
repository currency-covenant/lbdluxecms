import { getPayload } from 'payload'

import config from '../src/payload.config'

/**
 * Creates or updates the LifeWave catalog, keyed by SKU so it can be re-run.
 * SKUs come from LifeWave's public store listing. Images are added in the CMS.
 */
const products: { title: string; sku: string; productLine: string; order: number }[] = [
  { title: 'LifeWave X39® Patches', sku: '39000.022.009', productLine: 'X39', order: 1 },
  { title: 'LifeWave X49™ Patches', sku: '49000.022.001', productLine: 'X49', order: 2 },
  { title: 'X39® & X49® Performance Bundle', sku: '111121-US-CP', productLine: 'X39 / X49', order: 3 },
  { title: 'LifeWave X₂O™ Light-Infused™ Water', sku: 'LW-X2O-WM-USA', productLine: 'X₂O', order: 4 },
  { title: 'Cellular Performance System', sku: 'CELL-PERF-SYS-USA', productLine: 'Cellergize', order: 5 },
  { title: 'Cellergize™ Duo', sku: 'CELL-DUO-USA', productLine: 'Cellergize', order: 6 },
  { title: 'Cellergize™ Evening', sku: 'CELL-EVEN-USA', productLine: 'Cellergize', order: 7 },
  { title: 'Cellergize™ Morning', sku: 'CELL-MORN-USA', productLine: 'Cellergize', order: 8 },
  { title: 'Alavida Revive Eye Cream', sku: 'ALV-ECR-USA', productLine: 'Alavida', order: 9 },
  { title: 'LifeWave Y-Age Aeon® Patches', sku: '36552.022.001', productLine: 'Y-Age', order: 10 },
  { title: 'LifeWave Y-Age Glutathione Patches', sku: '36001.022.001', productLine: 'Y-Age', order: 11 },
  { title: 'LifeWave Y-Age Carnosine Patches', sku: '36551.022.001', productLine: 'Y-Age', order: 12 },
  { title: 'LifeWave Y-Age System Kit', sku: '36553.022.001', productLine: 'Y-Age', order: 13 },
  { title: 'LifeWave IceWave® Patches', sku: '34001.022.001', productLine: 'IceWave', order: 14 },
  { title: 'LifeWave Energy Enhancer® Patches', sku: '31001.022.001', productLine: 'Energy Enhancer', order: 15 },
  { title: 'LifeWave Silent Nights® Patches', sku: '32001.022.001', productLine: 'Silent Nights', order: 16 },
  { title: 'LifeWave Alavida® Patches', sku: 'ALV-PATCH-USA', productLine: 'Alavida', order: 17 },
  { title: 'LifeWave Alavida® Nightly Restore Facial Crème', sku: 'ALV-CR-USA', productLine: 'Alavida', order: 18 },
  { title: 'LifeWave Alavida® Facial Nectar', sku: 'ALV-NEC-USA', productLine: 'Alavida', order: 19 },
  { title: 'LifeWave Alavida® Regenerating Trio', sku: 'ALV-TRIO-USA-EN', productLine: 'Alavida', order: 20 },
  { title: 'LifeWave SP6 Complete® Patches', sku: '38001.022.001', productLine: 'SP6 Complete', order: 21 },
  { title: 'LifeWave X₂O™ Filter Replacement Bundle', sku: 'LW-X2O-Filter-Bundle', productLine: 'X₂O', order: 22 },
  { title: 'LifeWave X₂O™ Primary Filter Replacement', sku: 'LW-X2O-PFLT', productLine: 'X₂O', order: 23 },
  { title: 'LifeWave X₂O™ Secondary Filter Replacement', sku: 'LW-X2O-SFLT', productLine: 'X₂O', order: 24 },
  { title: 'LifeWave AcuLife® Patches', sku: '30001.022.001', productLine: 'AcuLife', order: 25 },
]

const payload = await getPayload({ config })

for (const product of products) {
  const { docs } = await payload.find({
    collection: 'lifewave-products',
    where: { sku: { equals: product.sku } },
    limit: 1,
  })
  if (docs[0]) {
    await payload.update({ collection: 'lifewave-products', id: docs[0].id, data: product })
    console.log(`Updated ${product.sku}`)
  } else {
    await payload.create({ collection: 'lifewave-products', data: product })
    console.log(`Created ${product.sku}`)
  }
}

process.exit(0)
