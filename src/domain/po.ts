import { prettyDate, dayToDate } from './time.js'
import { roundUpTo } from './stats.js'
import type { Dataset, Plan, PoLine, PurchaseOrder } from './types.js'

const line = (p: Plan, qty: number): PoLine => ({ skuId: p.sku.id, name: p.sku.name, qty, unitCost: p.sku.cost, value: qty * p.sku.cost, status: p.status })

/** One draft order per supplier. `overrides` lets the owner change a quantity; 0 removes the line. */
export function buildOrders(plans: Plan[], overrides: Record<string, number> = {}, today = 0): PurchaseOrder[] {
  const bySupplier = new Map<string, Plan[]>()
  for (const p of plans) bySupplier.set(p.supplier.id, [...(bySupplier.get(p.supplier.id) ?? []), p])
  const orders: PurchaseOrder[] = []
  for (const [, group] of bySupplier) {
    const lines: PoLine[] = []
    for (const p of group) {
      const qty = overrides[p.sku.id] ?? p.orderQty
      if (qty > 0) lines.push(line(p, Math.max(qty, 0)))
    }
    if (lines.length === 0) continue
    lines.sort((a, b) => b.value - a.value)
    const total = lines.reduce((a, l) => a + l.value, 0)
    const supplier = (group[0] as Plan).supplier
    const shortBy = Math.max(0, supplier.minOrderValue - total)
    orders.push({ supplier, lines, total, shortBy, topUp: shortBy > 0 ? topUpLines(group, lines, shortBy) : [], eta: today + supplier.leadDays })
  }
  return orders.sort((a, b) => urgency(b) - urgency(a))
}

const urgency = (o: PurchaseOrder): number => o.lines.reduce((a, l) => a + (l.status === 'stockout' ? 3 : l.status === 'critical' ? 2 : 1), 0)

/** Items that are healthy now but closest to their reorder point, added until the minimum order is reached. */
function topUpLines(group: Plan[], taken: PoLine[], shortBy: number): PoLine[] {
  const used = new Set(taken.map((l) => l.skuId))
  const cands = group
    .filter((p) => !used.has(p.sku.id) && p.status === 'ok' && p.reorderPoint > 0)
    .sort((a, b) => a.position / a.reorderPoint - b.position / b.reorderPoint)
  const out: PoLine[] = []
  let got = 0
  for (const p of cands) {
    if (got >= shortBy) break
    const qty = roundUpTo(Math.max(p.target - p.position, p.sku.moq, p.sku.packSize), p.sku.packSize)
    out.push(line(p, qty))
    got += qty * p.sku.cost
  }
  return got >= shortBy ? out : []
}

export function poText(order: PurchaseOrder, data: Dataset): string {
  const date = prettyDate(dayToDate(data.startDate, data.today))
  const rows = order.lines.map((l) => `- ${l.name}: ${l.qty} units @ ₹${l.unitCost} = ₹${Math.round(l.value).toLocaleString('en-IN')}`)
  return [
    `Hello ${order.supplier.name},`,
    '',
    `Please supply the following for ${data.shop} (order date ${date}):`,
    ...rows,
    '',
    `Order total: ₹${Math.round(order.total).toLocaleString('en-IN')}`,
    `We need delivery by ${prettyDate(dayToDate(data.startDate, order.eta))}. Please confirm the date and any item you cannot supply in full.`,
    '',
    `Thank you,`,
    data.shop,
  ].join('\n')
}

export function poCsv(order: PurchaseOrder): string {
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  return ['sku,name,qty,unit_cost,value', ...order.lines.map((l) => [l.skuId, esc(l.name), l.qty, l.unitCost, l.value.toFixed(2)].join(','))].join('\n')
}
