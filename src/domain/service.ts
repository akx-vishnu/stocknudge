import { buildOrders, poText } from './po.js'
import { planAll } from './plan.js'
import { estimateRoi, summarise, type Roi, type Summary } from './roi.js'
import type { Dataset, Plan, PurchaseOrder, Settings } from './types.js'

export interface Analysis {
  plans: Plan[]
  orders: PurchaseOrder[]
  summary: Summary
  roi: Roi
}

export function analyse(data: Dataset, settings: Settings, overrides: Record<string, number> = {}): Analysis {
  const plans = planAll(data, settings)
  const summary = summarise(plans)
  return { plans, orders: buildOrders(plans, overrides, data.today), summary, roi: estimateRoi(summary) }
}

export interface Brief {
  shop: string
  today: number
  counts: Summary['counts']
  ordersToday: number
  orderValue: number
  marginAtRisk: number
  urgent: { sku: string; name: string; status: string; cover: number | null; orderQty: number; supplier: string }[]
  orders: { supplier: string; lines: number; total: number; shortBy: number; text: string }[]
}

/** Compact result used by the API: the ten most urgent items and one drafted order per supplier. */
export function brief(data: Dataset, settings: Settings): Brief {
  const a = analyse(data, settings)
  const rank = { stockout: 0, critical: 1, reorder: 2, ok: 3, overstock: 4, dead: 5 } as const
  const urgent = [...a.plans].filter((p) => p.orderQty > 0).sort((x, y) => rank[x.status] - rank[y.status] || y.marginAtRisk - x.marginAtRisk).slice(0, 10)
  return {
    shop: data.shop,
    today: data.today,
    counts: a.summary.counts,
    ordersToday: a.summary.ordersToday,
    orderValue: Math.round(a.summary.orderValue),
    marginAtRisk: Math.round(a.summary.marginAtRisk),
    urgent: urgent.map((p) => ({ sku: p.sku.id, name: p.sku.name, status: p.status, cover: Number.isFinite(p.cover) ? p.cover : null, orderQty: p.orderQty, supplier: p.supplier.name })),
    orders: a.orders.map((o) => ({ supplier: o.supplier.name, lines: o.lines.length, total: Math.round(o.total), shortBy: Math.round(o.shortBy), text: poText(o, data) })),
  }
}
