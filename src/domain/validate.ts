import type { Settings } from './types.js'
import { DEFAULT_SETTINGS } from './plan.js'

export class BadRequest extends Error {}

export function parseSettings(v: unknown): Settings {
  if (v === undefined || v === null) return { ...DEFAULT_SETTINGS }
  if (typeof v !== 'object') throw new BadRequest('settings must be an object')
  const o = v as Record<string, unknown>
  const sl = o.serviceLevel ?? DEFAULT_SETTINGS.serviceLevel
  const rd = o.reviewDays ?? DEFAULT_SETTINGS.reviewDays
  if (typeof sl !== 'number' || !(sl >= 0.8 && sl <= 0.99)) throw new BadRequest('serviceLevel must be a number from 0.80 to 0.99')
  if (typeof rd !== 'number' || !Number.isInteger(rd) || rd < 1 || rd > 30) throw new BadRequest('reviewDays must be a whole number from 1 to 30')
  return { serviceLevel: sl, reviewDays: rd }
}
export function parseCsvField(v: unknown, name: string, max = 3_000_000): string {
  if (typeof v !== 'string') throw new BadRequest(`${name} must be a string`)
  if (v.length > max) throw new BadRequest(`${name} is larger than ${Math.round(max / 1_000_000)} MB`)
  return v
}
