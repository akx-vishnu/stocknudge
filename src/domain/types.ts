export type Status = 'stockout' | 'critical' | 'reorder' | 'ok' | 'overstock' | 'dead'
export type AbcClass = 'A' | 'B' | 'C'

export interface Supplier {
  id: string
  name: string
  /** Calendar days from order to delivery when all goes well. */
  leadDays: number
  /** Share of orders that arrive on time, 0 to 1. */
  reliability: number
  /** Smallest order value the supplier accepts. */
  minOrderValue: number
  contact: string
}

export interface Sku {
  id: string
  name: string
  category: string
  cost: number
  price: number
  stock: number
  onOrder: number
  /** Cases come in packs of this many units. */
  packSize: number
  /** Smallest number of units per order line. */
  moq: number
  supplierId: string
}

/** One sale line: day is a whole number of days since the data set started. */
export interface SaleRow {
  day: number
  sku: string
  qty: number
}

export interface Dataset {
  shop: string
  /** ISO date of day 0. */
  startDate: string
  /** The last day in the data. */
  today: number
  skus: Sku[]
  suppliers: Supplier[]
  sales: SaleRow[]
}

export interface Settings {
  /** Target in-stock probability per reorder cycle, 0.80 to 0.99. */
  serviceLevel: number
  /** How often the owner orders, in days. */
  reviewDays: number
}

export interface Forecast {
  /** Expected units per day now (deseasonalised). */
  daily: number
  /** Standard deviation of daily demand around the weekday pattern. */
  sigma: number
  /** Multiplier for each weekday, Sunday = 0. */
  weekday: number[]
  /** Last 14 days against the 42 before. 1 = flat. */
  momentum: number
  /** Days with any sale in the last 120. */
  activeDays: number
  /** Units sold in the last 30 days. */
  sold30: number
}

export interface Plan {
  sku: Sku
  supplier: Supplier
  forecast: Forecast
  abc: AbcClass
  /** Lead time the plan uses: supplier lead plus a buffer for late deliveries. */
  leadEff: number
  z: number
  safety: number
  reorderPoint: number
  /** Order-up-to level. */
  target: number
  position: number
  /** Whole days of stock left at the expected rate. */
  cover: number
  stockoutDay: number | null
  status: Status
  /** Units to order now, packs and minimums applied. 0 when nothing is needed. */
  orderQty: number
  orderValue: number
  /** Margin lost if the shelf empties before a new order lands. */
  marginAtRisk: number
  /** Cash tied up in units beyond the order-up-to level. */
  excessCash: number
  why: string[]
}

export interface PoLine {
  skuId: string
  name: string
  qty: number
  unitCost: number
  value: number
  status: Status
}

export interface PurchaseOrder {
  supplier: Supplier
  lines: PoLine[]
  total: number
  /** Positive when the order is below the supplier minimum. */
  shortBy: number
  /** Cheapest way to reach the minimum: extra lines from items that will need ordering soon. */
  topUp: PoLine[]
  eta: number
}

export const STATUS_LABEL: Record<Status, string> = {
  stockout: 'Out of stock',
  critical: 'Will run out first',
  reorder: 'Reorder now',
  ok: 'Healthy',
  overstock: 'Overstocked',
  dead: 'Not selling',
}
export const STATUS_ORDER: Status[] = ['stockout', 'critical', 'reorder', 'ok', 'overstock', 'dead']
