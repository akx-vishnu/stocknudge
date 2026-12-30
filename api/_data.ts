import { buildDataset } from '../src/domain/csv.js'
import { demoDataset } from '../src/domain/seed.js'
import { BadRequest, parseCsvField } from '../src/domain/validate.js'
import type { Dataset } from '../src/domain/types.js'

/** `{ demo: true }` uses the built-in shop; otherwise `sales` and `stock` are CSV text. */
export function datasetFrom(body: Record<string, unknown>): { data: Dataset; warnings: string[] } {
  if (body.demo === true) return { data: demoDataset(), warnings: [] }
  const { data, errors } = buildDataset(parseCsvField(body.sales, 'sales'), parseCsvField(body.stock, 'stock'), typeof body.shop === 'string' ? body.shop.slice(0, 60) : 'Your shop')
  if (!data) throw new BadRequest(errors.slice(0, 3).map((e) => e.message).join(' '))
  return { data, warnings: errors.map((e) => e.message) }
}
