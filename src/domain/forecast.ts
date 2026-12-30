import { mean, stdev } from './stats.js'
import { weekdayOf } from './time.js'
import type { Forecast, SaleRow } from './types.js'

export const HISTORY = 120
export const FIT_WINDOW = 56

/** Units sold per day for one SKU, oldest first, length = days (ending on `today`). */
export function dailySeries(sales: SaleRow[], sku: string, today: number, days = HISTORY): number[] {
  const out = Array.from<number>({ length: days }).fill(0)
  const first = today - days + 1
  for (const s of sales) {
    if (s.sku !== sku || s.day < first || s.day > today) continue
    out[s.day - first] = (out[s.day - first] ?? 0) + s.qty
  }
  return out
}

/** How much busier or quieter each weekday is than the average day (mean of the seven = 1). */
export function weekdayFactors(series: number[], today: number, start: string): number[] {
  const sums = Array.from<number>({ length: 7 }).fill(0)
  const counts = Array.from<number>({ length: 7 }).fill(0)
  const first = today - series.length + 1
  series.forEach((v, i) => {
    const w = weekdayOf(start, first + i)
    sums[w] = (sums[w] ?? 0) + v
    counts[w] = (counts[w] ?? 0) + 1
  })
  const overall = mean(series)
  if (overall <= 0) return Array.from<number>({ length: 7 }).fill(1)
  const raw = sums.map((s, w) => (counts[w] ? s / (counts[w] as number) / overall : 1))
  const m = mean(raw)
  return raw.map((r) => r / m)
}

/** Expected demand model: weekday pattern plus an exponentially weighted level and the noise around it. */
export function fitForecast(series: number[], today: number, start: string): Forecast {
  const weekday = weekdayFactors(series, today, start)
  const first = today - series.length + 1
  const window = series.slice(-FIT_WINDOW)
  const wFirst = today - window.length + 1
  const deseason = window.map((v, i) => v / Math.max(0.2, weekday[weekdayOf(start, wFirst + i)] ?? 1))
  const alpha = 0.12
  let level = deseason.length ? mean(deseason.slice(0, 7)) : 0
  for (const v of deseason) level = alpha * v + (1 - alpha) * level
  const resid = window.map((v, i) => v - level * (weekday[weekdayOf(start, wFirst + i)] ?? 1))
  const recent = mean(series.slice(-14))
  const before = mean(series.slice(-56, -14))
  const momentum = before > 0 ? recent / before : recent > 0 ? 2 : 1
  void first
  return {
    daily: level,
    sigma: stdev(resid),
    weekday,
    momentum,
    activeDays: series.filter((v) => v > 0).length,
    sold30: series.slice(-30).reduce((a, b) => a + b, 0),
  }
}

/** Expected units on a given day. */
export function expectedOn(f: Forecast, start: string, day: number): number {
  return Math.max(0, f.daily * (f.weekday[weekdayOf(start, day)] ?? 1))
}

/** Expected units over the next n days starting tomorrow. */
export function demandOver(f: Forecast, start: string, today: number, n: number): number {
  let t = 0
  for (let i = 1; i <= Math.ceil(n); i++) t += expectedOn(f, start, today + i) * Math.min(1, n - i + 1)
  return t
}
