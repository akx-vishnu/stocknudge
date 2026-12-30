import { dailySeries, expectedOn, fitForecast } from '../src/domain/forecast.js'
import { BadRequest } from '../src/domain/validate.js'
import { datasetFrom } from './_data.js'
import { failure, json, readJson } from './_shared.js'

/** POST { demo: true | sales, stock, sku, days? } -> expected units a day for the next days. */
export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await readJson(req)) as Record<string, unknown> | null
    if (typeof body !== 'object' || body === null) throw new BadRequest('body must be an object')
    const { data } = datasetFrom(body)
    if (typeof body.sku !== 'string' || !data.skus.some((s) => s.id === body.sku)) throw new BadRequest('sku not found')
    const days = body.days === undefined ? 14 : body.days
    if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 60) throw new BadRequest('days must be a whole number from 1 to 60')
    const f = fitForecast(dailySeries(data.sales, body.sku, data.today), data.today, data.startDate)
    return json({ sku: body.sku, daily: f.daily, sigma: f.sigma, momentum: f.momentum, next: Array.from({ length: days }, (_, i) => ({ day: data.today + i + 1, units: Math.round(expectedOn(f, data.startDate, data.today + i + 1) * 10) / 10 })) })
  } catch (err) {
    return failure(err)
  }
}
