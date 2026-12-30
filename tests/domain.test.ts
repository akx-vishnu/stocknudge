import { describe, expect, it } from 'vitest'
import { buildDataset, MAX_ROWS, parseSales, parseStock, splitCsv } from '../src/domain/csv.js'
import { dailySeries, demandOver, expectedOn, fitForecast, weekdayFactors } from '../src/domain/forecast.js'
import { abcClasses, DEFAULT_SETTINGS, effectiveLead, planAll, planSku } from '../src/domain/plan.js'
import { buildOrders, poCsv, poText } from '../src/domain/po.js'
import { estimateRoi, summarise } from '../src/domain/roi.js'
import { mulberry32, roll } from '../src/domain/rng.js'
import { demoDataset, salesCsv, stockCsv, SUPPLIERS } from '../src/domain/seed.js'
import { analyse, brief } from '../src/domain/service.js'
import { clamp, mean, money, roundUpTo, stdev, zScore } from '../src/domain/stats.js'
import { dateToDay, dayToDate, prettyDate, weekdayOf } from '../src/domain/time.js'
import type { Dataset, Sku, Supplier } from '../src/domain/types.js'
import { BadRequest, parseCsvField, parseSettings } from '../src/domain/validate.js'

const sup: Supplier = { id: 's', name: 'Test Co', leadDays: 4, reliability: 1, minOrderValue: 0, contact: '' }
const sku = (over: Partial<Sku> = {}): Sku => ({ id: 'A', name: 'Item A', category: 'x', cost: 10, price: 15, stock: 100, onOrder: 0, packSize: 1, moq: 1, supplierId: 's', ...over })
/** A flat 5 a day for 120 days starting on a Sunday. */
const flat = (stock: number, over: Partial<Sku> = {}, perDay = 5, s: Supplier = sup): Dataset => ({
  shop: 'T',
  startDate: '2026-09-06',
  today: 119,
  skus: [sku({ stock, ...over })],
  suppliers: [s],
  sales: Array.from({ length: 120 }, (_, day) => ({ day, sku: 'A', qty: perDay })),
})

describe('stats', () => {
  it('computes mean and stdev', () => {
    expect(mean([])).toBe(0)
    expect(mean([2, 4, 6])).toBe(4)
    expect(stdev([5])).toBe(0)
    expect(stdev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 2)
  })
  it('approximates the inverse normal', () => {
    expect(zScore(0.5)).toBeCloseTo(0, 3)
    expect(zScore(0.95)).toBeCloseTo(1.645, 2)
    expect(zScore(0.99)).toBeCloseTo(2.326, 2)
    expect(zScore(0.05)).toBeCloseTo(-1.645, 2)
  })
  it('rounds up to packs and formats rupees', () => {
    expect(roundUpTo(13, 12)).toBe(24)
    expect(roundUpTo(12, 12)).toBe(12)
    expect(roundUpTo(2.2, 1)).toBe(3)
    expect(clamp(5, 0, 3)).toBe(3)
    expect(money(123456)).toBe('₹1,23,456')
  })
})

describe('time and rng', () => {
  it('converts between days and dates', () => {
    expect(dayToDate('2026-09-02', 0)).toBe('2026-09-02')
    expect(dayToDate('2026-09-02', 30)).toBe('2026-10-02')
    expect(dateToDay('2026-09-02', '2026-09-12')).toBe(10)
    expect(dateToDay('2026-09-02', '2026-02-30')).toBeNull()
    expect(dateToDay('2026-09-02', 'nope')).toBeNull()
    expect(weekdayOf('2026-09-06', 0)).toBe(0)
    expect(prettyDate('2026-09-02')).toMatch(/2 Sep/)
  })
  it('is deterministic', () => {
    const a = mulberry32(7)
    const b = mulberry32(7)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
    expect(roll('x')).toBe(roll('x'))
    expect(roll('x')).not.toBe(roll('y'))
  })
})

describe('forecast', () => {
  it('builds a daily series ending today', () => {
    const d = flat(10)
    const s = dailySeries(d.sales, 'A', d.today)
    expect(s).toHaveLength(120)
    expect(s.every((v) => v === 5)).toBe(true)
    expect(dailySeries(d.sales, 'missing', d.today).every((v) => v === 0)).toBe(true)
  })
  it('recovers a flat rate with no noise', () => {
    const d = flat(10)
    const f = fitForecast(dailySeries(d.sales, 'A', d.today), d.today, d.startDate)
    expect(f.daily).toBeCloseTo(5, 1)
    expect(f.sigma).toBeLessThan(0.1)
    expect(f.momentum).toBeCloseTo(1, 2)
    expect(f.sold30).toBe(150)
  })
  it('finds a weekend peak', () => {
    const start = '2026-09-06'
    const series = Array.from({ length: 70 }, (_, i) => (weekdayOf(start, i) === 6 ? 20 : 5))
    const w = weekdayFactors(series, 69, start)
    expect(w[6]).toBeGreaterThan(2)
    expect(w[1]).toBeLessThan(1)
    expect(w.reduce((a, b) => a + b, 0) / 7).toBeCloseTo(1, 5)
  })
  it('returns flat factors for a product that never sells', () => {
    expect(weekdayFactors(Array.from({ length: 28 }, () => 0), 27, '2026-09-06')).toEqual([1, 1, 1, 1, 1, 1, 1])
  })
  it('sums expected demand over a horizon, including fractions', () => {
    const d = flat(10)
    const f = fitForecast(dailySeries(d.sales, 'A', d.today), d.today, d.startDate)
    expect(demandOver(f, d.startDate, d.today, 4)).toBeCloseTo(20, 0)
    expect(demandOver(f, d.startDate, d.today, 2.5)).toBeCloseTo(12.5, 0)
    expect(expectedOn(f, d.startDate, 130)).toBeGreaterThan(4)
  })
  it('reads rising momentum', () => {
    const series = Array.from({ length: 120 }, (_, i) => (i >= 106 ? 12 : 4))
    expect(fitForecast(series, 119, '2026-09-06').momentum).toBeGreaterThan(2)
  })
})

describe('planning', () => {
  it('adds a buffer to the lead time for unreliable suppliers', () => {
    expect(effectiveLead({ ...sup, leadDays: 4, reliability: 1 })).toBe(4)
    expect(effectiveLead({ ...sup, leadDays: 4, reliability: 0.75 })).toBe(6)
    expect(effectiveLead({ ...sup, leadDays: 10, reliability: 0.5 })).toBe(20)
  })
  it('splits products into A, B and C by revenue', () => {
    const rev = new Map([['a', 800], ['b', 150], ['c', 40], ['d', 10]])
    const abc = abcClasses(rev)
    expect(abc.get('a')).toBe('A')
    expect(abc.get('b')).toBe('B')
    expect(abc.get('c')).toBe('C')
    expect(abc.get('d')).toBe('C')
  })
  it('marks an empty shelf with demand as a stockout', () => {
    const p = planAll(flat(0), DEFAULT_SETTINGS)[0]!
    expect(p.status).toBe('stockout')
    expect(p.orderQty).toBeGreaterThan(0)
    expect(p.marginAtRisk).toBeGreaterThan(0)
  })
  it('flags a product that runs out inside the lead time as critical', () => {
    const p = planAll(flat(10), DEFAULT_SETTINGS)[0]!
    expect(p.status).toBe('critical')
    expect(p.cover).toBe(2)
  })
  it('flags reorder when stock is below the reorder point but lasts past the lead time', () => {
    const p = planAll(flat(20), DEFAULT_SETTINGS)[0]!
    expect(p.status).toBe('reorder')
    expect(p.position).toBeLessThanOrEqual(p.reorderPoint)
  })
  it('keeps a well stocked product healthy and orders nothing', () => {
    const p = planAll(flat(90), DEFAULT_SETTINGS)[0]!
    expect(p.status).toBe('ok')
    expect(p.orderQty).toBe(0)
  })
  it('flags overstock and dead stock', () => {
    expect(planAll(flat(2000), DEFAULT_SETTINGS)[0]!.status).toBe('overstock')
    const dead = flat(50)
    dead.sales = dead.sales.filter((r) => r.day < 60)
    const p = planAll(dead, DEFAULT_SETTINGS)[0]!
    expect(p.status).toBe('dead')
    expect(p.orderQty).toBe(0)
    expect(p.why.join(' ')).toMatch(/Do not reorder/)
  })
  it('counts stock already on order', () => {
    const without = planAll(flat(10), DEFAULT_SETTINGS)[0]!
    const withOo = planAll(flat(10, { onOrder: 500 }), DEFAULT_SETTINGS)[0]!
    expect(withOo.position).toBe(510)
    expect(withOo.orderQty).toBe(0)
    expect(without.orderQty).toBeGreaterThan(0)
  })
  it('rounds the order to the pack size and the minimum', () => {
    const p = planAll(flat(0, { packSize: 12, moq: 24 }), DEFAULT_SETTINGS)[0]!
    expect(p.orderQty % 12).toBe(0)
    expect(p.orderQty).toBeGreaterThanOrEqual(24)
  })
  it('orders more at a higher service level and a slower supplier', () => {
    const lo = planAll(flat(0), { serviceLevel: 0.8, reviewDays: 7 })[0]!
    const hi = planAll(flat(0), { serviceLevel: 0.99, reviewDays: 7 })[0]!
    expect(hi.z).toBeGreaterThan(lo.z)
    const slow = planAll(flat(0, {}, 5, { ...sup, leadDays: 14 }), DEFAULT_SETTINGS)[0]!
    expect(slow.target).toBeGreaterThan(lo.target)
  })
  it('explains itself with the actual numbers', () => {
    const p = planAll(flat(10), DEFAULT_SETTINGS)[0]!
    const text = p.why.join('\n')
    expect(text).toMatch(/about 5\.0 a day/)
    expect(text).toMatch(/95% service level/)
    expect(text).toMatch(/Reorder point/)
  })
  it('falls back to a default supplier when the id is unknown', () => {
    const d = flat(0, { supplierId: 'ghost' })
    expect(planAll(d, DEFAULT_SETTINGS)[0]!.supplier.name).toBe('No supplier')
  })
  it('plans a single sku directly', () => {
    const d = flat(10)
    const p = planSku(d, d.skus[0]!, DEFAULT_SETTINGS, 'A', sup)
    expect(p.abc).toBe('A')
    expect(p.leadEff).toBe(4)
  })
})

describe('purchase orders', () => {
  const d = demoDataset()
  const a = analyse(d, DEFAULT_SETTINGS)
  it('makes one order per supplier that needs something', () => {
    const ids = a.orders.map((o) => o.supplier.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(a.orders.length).toBeGreaterThanOrEqual(3)
  })
  it('totals match their lines', () => {
    for (const o of a.orders) expect(o.total).toBeCloseTo(o.lines.reduce((s, l) => s + l.qty * l.unitCost, 0), 5)
  })
  it('applies owner overrides and drops zero lines', () => {
    const first = a.orders[0]!.lines[0]!
    const changed = buildOrders(a.plans, { [first.skuId]: first.qty + 10 }, d.today)
    expect(changed.find((o) => o.supplier.id === a.orders[0]!.supplier.id)!.lines.find((l) => l.skuId === first.skuId)!.qty).toBe(first.qty + 10)
    const removed = buildOrders(a.plans, { [first.skuId]: 0 }, d.today)
    const sameSup = removed.find((o) => o.supplier.id === a.orders[0]!.supplier.id)
    expect(sameSup?.lines.some((l) => l.skuId === first.skuId) ?? false).toBe(false)
  })
  it('warns when an order is under the supplier minimum', () => {
    expect(a.orders.some((o) => o.shortBy > 0)).toBe(true)
    for (const o of a.orders) expect(o.shortBy).toBeCloseTo(Math.max(0, o.supplier.minOrderValue - o.total), 5)
  })
  it('suggests top-up lines that really close the gap', () => {
    const short = buildOrders(planAll(flat(10, { cost: 10 }, 5, { ...sup, minOrderValue: 100000 }), DEFAULT_SETTINGS), {}, 119)[0]!
    expect(short.shortBy).toBeGreaterThan(0)
    expect(short.topUp).toEqual([])
  })
  it('estimates arrival from the lead time', () => {
    for (const o of a.orders) expect(o.eta).toBe(d.today + o.supplier.leadDays)
  })
  it('renders a text order and a csv', () => {
    const o = a.orders[0]!
    expect(poText(o, d)).toContain(o.supplier.name)
    expect(poText(o, d)).toContain('₹')
    const csv = poCsv(o).split('\n')
    expect(csv[0]).toMatch(/sku/i)
    expect(csv.length).toBe(o.lines.length + 1)
  })
})

describe('summary and roi', () => {
  const a = analyse(demoDataset(), DEFAULT_SETTINGS)
  it('counts every product exactly once', () => {
    expect(Object.values(a.summary.counts).reduce((x, y) => x + y, 0)).toBe(a.summary.skus)
  })
  it('keeps availability between zero and one', () => {
    expect(a.summary.availability).toBeGreaterThan(0)
    expect(a.summary.availability).toBeLessThanOrEqual(1)
  })
  it('turns the summary into a value estimate', () => {
    const r = estimateRoi(a.summary)
    expect(r.marginSaved).toBeCloseTo(a.summary.marginAtRisk * 0.4, 5)
    expect(r.monthlyValue).toBeGreaterThan(0)
    expect(estimateRoi(summarise([])).monthlyValue).toBe(0)
  })
})

describe('demo shop', () => {
  const d = demoDataset()
  it('is deterministic', () => {
    expect(JSON.stringify(demoDataset())).toBe(JSON.stringify(d))
  })
  it('has realistic size and links', () => {
    expect(d.skus.length).toBeGreaterThanOrEqual(30)
    expect(d.suppliers).toHaveLength(SUPPLIERS.length)
    expect(d.sales.length).toBeGreaterThan(2000)
    const sup = new Set(d.suppliers.map((s) => s.id))
    for (const s of d.skus) expect(sup.has(s.supplierId)).toBe(true)
  })
  it('shows a mix of statuses so the demo has something to say', () => {
    const c = analyse(d, DEFAULT_SETTINGS).summary.counts
    expect(c.stockout).toBeGreaterThanOrEqual(1)
    expect((c.critical ?? 0) + (c.reorder ?? 0)).toBeGreaterThanOrEqual(5)
    expect(c.overstock).toBeGreaterThanOrEqual(1)
    expect(c.dead).toBeGreaterThanOrEqual(1)
  })
  it('round-trips through its own csv export', () => {
    const { data, errors } = buildDataset(salesCsv(d), stockCsv(d), d.shop)
    expect(errors).toEqual([])
    expect(data!.skus).toHaveLength(d.skus.length)
    const again = analyse(data!, DEFAULT_SETTINGS).summary
    expect(again.skus).toBe(d.skus.length)
  })
})

describe('csv import', () => {
  it('splits quotes, tabs and semicolons', () => {
    expect(splitCsv('a,"b,c",d')).toEqual([['a', 'b,c', 'd']])
    expect(splitCsv('a\tb;c')).toEqual([['a', 'b', 'c']])
    expect(splitCsv('\uFEFFx,y\r\n\r\n1,2')).toEqual([['x', 'y'], ['1', '2']])
    expect(splitCsv('"he said ""hi"""')).toEqual([['he said "hi"']])
  })
  it('parses sales with or without a header', () => {
    expect(parseSales('date,sku,qty\n2026-09-02,A,3').rows).toEqual([{ date: '2026-09-02', sku: 'A', qty: 3 }])
    expect(parseSales('2026-09-02,A,3').rows).toHaveLength(1)
  })
  it('reports each bad sales line with its number and keeps going', () => {
    const r = parseSales('date,sku,qty\n02/09/2026,A,3\n2026-09-03,A,x\n2026-09-04,,2\n2026-09-05,A,-1\n2026-02-30,A,1\n2026-09-06,A,4')
    expect(r.rows).toHaveLength(1)
    expect(r.errors.map((e) => e.line)).toEqual([2, 3, 4, 5, 6])
    expect(r.errors[0]!.message).toMatch(/YYYY-MM-DD/)
    expect(r.errors[3]!.message).toMatch(/Negative/)
  })
  it('rejects empty and oversized files', () => {
    expect(parseSales('').errors[0]!.message).toMatch(/empty/)
    const big = 'date,sku,qty\n' + Array.from({ length: MAX_ROWS + 1 }, () => '2026-09-02,A,1').join('\n')
    expect(parseSales(big).errors[0]!.message).toMatch(/Too many/)
  })
  it('parses stock with optional columns and sane defaults', () => {
    const r = parseStock('sku,stock,name,cost,price,pack,supplier,lead_days,on_order\nA,5,Apple,10,15,6,Fruit Co,3,2\nB,0')
    expect(r.errors).toEqual([])
    expect(r.items[0]).toMatchObject({ sku: 'A', stock: 5, name: 'Apple', cost: 10, pack: 6, supplier: 'Fruit Co', leadDays: 3, onOrder: 2 })
    expect(r.items[1]).toMatchObject({ sku: 'B', stock: 0, pack: 1, supplier: 'Default supplier', leadDays: 7 })
  })
  it('needs a header and valid stock', () => {
    expect(parseStock('A,5').errors[0]!.message).toMatch(/header/)
    const r = parseStock('sku,stock\nA,-2\n,3\nB,')
    expect(r.items).toHaveLength(0)
    expect(r.errors).toHaveLength(3)
  })
  it('builds a data set and warns about unknown SKUs', () => {
    const sales = ['date,sku,qty', ...Array.from({ length: 20 }, (_, i) => `2026-09-${String(i + 1).padStart(2, '0')},A,3`), '2026-09-20,Z,1'].join('\n')
    const { data, errors } = buildDataset(sales, 'sku,stock,cost\nA,4,10')
    expect(data!.today).toBe(19)
    expect(data!.skus[0]!.price).toBeCloseTo(13, 5)
    expect(errors.some((e) => /no stock row/.test(e.message))).toBe(true)
    expect(data!.sales.every((s) => s.sku === 'A')).toBe(true)
  })
  it('refuses data it cannot forecast from', () => {
    expect(buildDataset('', 'sku,stock\nA,1').data).toBeNull()
    expect(buildDataset('2026-09-01,A,1', 'sku,stock\nA,1').errors.some((e) => /14 days/.test(e.message))).toBe(true)
    const sales = Array.from({ length: 20 }, (_, i) => `2026-09-${String(i + 1).padStart(2, '0')},A,1`).join('\n')
    expect(buildDataset(sales, '').data).toBeNull()
  })
})

describe('validation', () => {
  it('defaults and bounds settings', () => {
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings({ serviceLevel: 0.9, reviewDays: 3 })).toEqual({ serviceLevel: 0.9, reviewDays: 3 })
    expect(() => parseSettings({ serviceLevel: 0.5 })).toThrow(BadRequest)
    expect(() => parseSettings({ reviewDays: 0 })).toThrow(BadRequest)
    expect(() => parseSettings({ reviewDays: 2.5 })).toThrow(BadRequest)
    expect(() => parseSettings('x')).toThrow(BadRequest)
  })
  it('checks csv fields', () => {
    expect(parseCsvField('abc', 'sales')).toBe('abc')
    expect(() => parseCsvField(5, 'sales')).toThrow(/string/)
    expect(() => parseCsvField('x'.repeat(20), 'sales', 10)).toThrow(/larger/)
  })
})

describe('brief', () => {
  it('is a compact view with the most urgent items first', () => {
    const b = brief(demoDataset(), DEFAULT_SETTINGS)
    expect(b.urgent.length).toBeLessThanOrEqual(10)
    expect(b.urgent[0]!.status).toBe('stockout')
    expect(b.orders.length).toBeGreaterThan(0)
    expect(b.orders[0]!.text).toContain('Please supply')
    expect(JSON.parse(JSON.stringify(b)).shop).toBe('Greenleaf Pantry')
  })
})
