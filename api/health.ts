import { json } from './_shared.js'
export function GET(): Response {
  return json({ ok: true, service: 'stocknudge', engine: 'ewma-weekday-safety-stock' })
}
