import { analyse } from '../src/domain/service.js'
import { poCsv, poText } from '../src/domain/po.js'
import { BadRequest, parseSettings } from '../src/domain/validate.js'
import { datasetFrom } from './_data.js'
import { failure, json, readJson } from './_shared.js'

/** POST { demo: true | sales, stock, supplier, settings? } -> the draft purchase order as text and CSV. */
export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await readJson(req)) as Record<string, unknown> | null
    if (typeof body !== 'object' || body === null) throw new BadRequest('body must be an object')
    const { data } = datasetFrom(body)
    const a = analyse(data, parseSettings(body.settings))
    const order = a.orders.find((o) => o.supplier.id === body.supplier)
    if (!order) throw new BadRequest('no order needed for that supplier')
    return json({ supplier: order.supplier.name, total: order.total, shortBy: order.shortBy, text: poText(order, data), csv: poCsv(order) })
  } catch (err) {
    return failure(err)
  }
}
