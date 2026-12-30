import { demandOver, dailySeries, fitForecast, expectedOn } from './forecast.js'
import { clamp, roundUpTo, zScore } from './stats.js'
import type { AbcClass, Dataset, Plan, Settings, Sku, Status, Supplier } from './types.js'

export const DEAD_DAYS = 45
export const OVERSTOCK_COVER = 90

export const DEFAULT_SETTINGS: Settings = { serviceLevel: 0.95, reviewDays: 7 }

/** Late deliveries lengthen the lead time you should plan for. */
export const effectiveLead = (s: Supplier): number => s.leadDays + Math.ceil((1 - s.reliability) * s.leadDays * 2)

/** ABC classes by revenue: A is the top 80%, B the next 15%, C the rest. */
export function abcClasses(revenue: Map<string, number>): Map<string, AbcClass> {
  const rows = [...revenue.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const total = rows.reduce((a, [, v]) => a + v, 0)
  const out = new Map<string, AbcClass>()
  let run = 0
  for (const [id, v] of rows) {
    const before = total > 0 ? run / total : 1
    out.set(id, before < 0.8 ? 'A' : before < 0.95 ? 'B' : 'C')
    run += v
  }
  return out
}

export function planSku(data: Dataset, sku: Sku, settings: Settings, abc: AbcClass, supplier: Supplier): Plan {
  const series = dailySeries(data.sales, sku.id, data.today)
  const forecast = fitForecast(series, data.today, data.startDate)
  const leadEff = effectiveLead(supplier)
  const horizon = leadEff + settings.reviewDays
  const z = zScore(clamp(settings.serviceLevel, 0.5, 0.999))
  const safety = z * forecast.sigma * Math.sqrt(horizon)
  const reorderPoint = demandOver(forecast, data.startDate, data.today, leadEff) + safety
  const target = demandOver(forecast, data.startDate, data.today, horizon) + safety
  const position = sku.stock + sku.onOrder
  const cover = forecast.daily > 0.001 ? Math.floor(sku.stock / forecast.daily) : Infinity

  let stockoutDay: number | null = null
  if (forecast.daily > 0.001) {
    let left = sku.stock
    for (let d = 1; d <= 365; d++) {
      left -= expectedOn(forecast, data.startDate, data.today + d)
      if (left < 0) {
        stockoutDay = data.today + d
        break
      }
    }
  }

  const lastSale = series.length - 1 - lastIndexOfPositive(series)
  const dead = sku.stock > 0 && lastSale >= DEAD_DAYS
  let status: Status
  if (sku.stock <= 0 && forecast.daily > 0.001) status = 'stockout'
  else if (dead) status = 'dead'
  else if (stockoutDay !== null && stockoutDay - data.today <= leadEff && position <= reorderPoint) status = 'critical'
  else if (position <= reorderPoint && forecast.daily > 0.001) status = 'reorder'
  else if (cover > OVERSTOCK_COVER && sku.stock > target * 1.8) status = 'overstock'
  else status = 'ok'

  let orderQty = 0
  if ((status === 'stockout' || status === 'critical' || status === 'reorder') && target > position) {
    orderQty = roundUpTo(Math.max(target - position, sku.moq), sku.packSize)
  }
  const margin = sku.price - sku.cost
  const daysShort = status === 'stockout' ? leadEff : stockoutDay !== null ? Math.max(0, leadEff - (stockoutDay - data.today)) : 0
  const marginAtRisk = daysShort * forecast.daily * margin
  const excessCash = Math.max(0, sku.stock - Math.max(target, 0)) * sku.cost

  const why = explain({ sku, supplier, forecast, leadEff, horizon, z, safety, reorderPoint, target, position, orderQty, settings, status, lastSale })
  return { sku, supplier, forecast, abc, leadEff, z, safety, reorderPoint, target, position, cover, stockoutDay, status, orderQty, orderValue: orderQty * sku.cost, marginAtRisk, excessCash, why }
}

function lastIndexOfPositive(xs: number[]): number {
  for (let i = xs.length - 1; i >= 0; i--) if ((xs[i] ?? 0) > 0) return i
  return -1
}

interface Ctx {
  sku: Sku
  supplier: Supplier
  forecast: Plan['forecast']
  leadEff: number
  horizon: number
  z: number
  safety: number
  reorderPoint: number
  target: number
  position: number
  orderQty: number
  settings: Settings
  status: Status
  lastSale: number
}

function explain(c: Ctx): string[] {
  const f = c.forecast
  const lines = [
    `You sell about ${f.daily.toFixed(1)} a day (${f.sold30} in the last 30 days), with a typical swing of ±${f.sigma.toFixed(1)} a day.`,
    `${c.supplier.name} delivers in ${c.supplier.leadDays} days and ${Math.round(c.supplier.reliability * 100)}% of orders are on time, so we plan for ${c.leadEff} days.`,
    `Safety stock for a ${Math.round(c.settings.serviceLevel * 100)}% service level over ${c.horizon} days (lead time plus your ${c.settings.reviewDays}-day order rhythm): ${c.z.toFixed(2)} × ${f.sigma.toFixed(1)} × √${c.horizon} = ${c.safety.toFixed(0)} units.`,
    `Reorder point = demand during the lead time + safety stock = ${c.reorderPoint.toFixed(0)} units. You hold ${c.sku.stock}${c.sku.onOrder ? ` plus ${c.sku.onOrder} on order` : ''}.`,
  ]
  if (c.orderQty > 0) lines.push(`Order up to ${c.target.toFixed(0)}: ${c.orderQty} units (${Math.round(c.orderQty / c.sku.packSize)} × pack of ${c.sku.packSize}${c.sku.moq > c.sku.packSize ? `, minimum ${c.sku.moq}` : ''}).`)
  if (c.status === 'dead') lines.push(`No sale for ${c.lastSale} days. Do not reorder; consider a markdown or return.`)
  if (c.status === 'overstock') lines.push(`You hold more than ${OVERSTOCK_COVER} days of stock. Pause orders until it sells down.`)
  if (f.momentum > 1.25) lines.push(`Sales are up ${Math.round((f.momentum - 1) * 100)}% on the last 14 days, so the plan leans toward ordering earlier.`)
  if (f.momentum < 0.75 && f.sold30 > 0) lines.push(`Sales are down ${Math.round((1 - f.momentum) * 100)}% on the last 14 days. Watch before ordering the full amount.`)
  return lines
}

export function planAll(data: Dataset, settings: Settings): Plan[] {
  const revenue = new Map<string, number>()
  const price = new Map(data.skus.map((s) => [s.id, s.price]))
  for (const r of data.sales) if (r.day > data.today - 90) revenue.set(r.sku, (revenue.get(r.sku) ?? 0) + r.qty * (price.get(r.sku) ?? 0))
  for (const s of data.skus) if (!revenue.has(s.id)) revenue.set(s.id, 0)
  const abc = abcClasses(revenue)
  const sup = new Map(data.suppliers.map((s) => [s.id, s]))
  const fallback: Supplier = { id: 'none', name: 'No supplier', leadDays: 7, reliability: 0.9, minOrderValue: 0, contact: '' }
  return data.skus.map((sku) => planSku(data, sku, settings, abc.get(sku.id) ?? 'C', sup.get(sku.supplierId) ?? fallback))
}
