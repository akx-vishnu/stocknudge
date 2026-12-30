import type { Plan } from './types.js'

export interface Summary {
  skus: number
  counts: Record<string, number>
  marginAtRisk: number
  excessCash: number
  deadCash: number
  orderValue: number
  ordersToday: number
  stockoutNow: number
  /** Share of revenue (last 90 days) from SKUs that are not out of stock or critical. */
  availability: number
}

export function summarise(plans: Plan[]): Summary {
  const counts: Record<string, number> = { stockout: 0, critical: 0, reorder: 0, ok: 0, overstock: 0, dead: 0 }
  let marginAtRisk = 0
  let excessCash = 0
  let deadCash = 0
  let orderValue = 0
  let ordersToday = 0
  let rev = 0
  let revBad = 0
  for (const p of plans) {
    counts[p.status] = (counts[p.status] ?? 0) + 1
    marginAtRisk += p.marginAtRisk
    if (p.status === 'dead') deadCash += p.sku.stock * p.sku.cost
    else excessCash += p.excessCash
    orderValue += p.orderValue
    if (p.orderQty > 0) ordersToday++
    const r = p.forecast.sold30 * p.sku.price
    rev += r
    if (p.status === 'stockout' || p.status === 'critical') revBad += r
  }
  return { skus: plans.length, counts, marginAtRisk, excessCash, deadCash, orderValue, ordersToday, stockoutNow: counts.stockout ?? 0, availability: rev > 0 ? 1 - revBad / rev : 1 }
}

export interface Roi {
  marginSaved: number
  cashFreed: number
  hoursSaved: number
  monthlyValue: number
}

/** Illustrative: assumes the owner follows the plan, 40% of lost sales are lost for good and 5% of excess cash is freed per month. */
export function estimateRoi(s: Summary, hourlyRate = 400): Roi {
  const marginSaved = s.marginAtRisk * 0.4
  const cashFreed = (s.excessCash + s.deadCash) * 0.35
  const hoursSaved = Math.round(s.skus * 0.05 * 4 * 10) / 10
  return { marginSaved, cashFreed, hoursSaved, monthlyValue: marginSaved * 4 + hoursSaved * hourlyRate }
}
