import { brief } from '../src/domain/service.js'
import { BadRequest, parseSettings } from '../src/domain/validate.js'
import { datasetFrom } from './_data.js'
import { failure, json, readJson } from './_shared.js'

/** POST { demo: true | sales, stock, settings? } -> the ten most urgent items and one drafted order per supplier. */
export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await readJson(req)) as Record<string, unknown> | null
    if (typeof body !== 'object' || body === null) throw new BadRequest('body must be an object')
    const { data, warnings } = datasetFrom(body)
    return json({ ...brief(data, parseSettings(body.settings)), warnings })
  } catch (err) {
    return failure(err)
  }
}
