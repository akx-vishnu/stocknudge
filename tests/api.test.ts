import { afterEach, describe, expect, it, vi } from 'vitest'
import { POST as analyze } from '../api/analyze.js'
import { POST as forecast } from '../api/forecast.js'
import { GET as health } from '../api/health.js'
import { POST as order } from '../api/order.js'
import { fetchBrief } from '../src/api.js'
import { DEFAULT_SETTINGS } from '../src/domain/plan.js'
import { demoDataset, salesCsv, stockCsv } from '../src/domain/seed.js'

const post = (body: unknown): Request => new Request('http://x/api', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json' } })
afterEach(() => vi.unstubAllGlobals())

describe('api handlers', () => {
  it('health reports the service', async () => {
    const j = await health().json()
    expect(j.ok).toBe(true)
    expect(j.service).toBe('stocknudge')
  })
  it('analyze returns urgent items and drafted orders for the demo', async () => {
    const r = await analyze(post({ demo: true }))
    expect(r.status).toBe(200)
    const j = await r.json()
    expect(j.urgent.length).toBeGreaterThan(0)
    expect(j.orders[0].text).toContain('Please supply')
    expect(j.warnings).toEqual([])
  })
  it('analyze accepts csv text and reports row warnings', async () => {
    const d = demoDataset()
    const r = await analyze(post({ sales: salesCsv(d) + '\nnot-a-date,A,1', stock: stockCsv(d) }))
    expect(r.status).toBe(200)
    expect((await r.json()).warnings.length).toBeGreaterThan(0)
  })
  it('analyze honours the service level setting', async () => {
    const lo = await (await analyze(post({ demo: true, settings: { serviceLevel: 0.8, reviewDays: 7 } }))).json()
    const hi = await (await analyze(post({ demo: true, settings: { serviceLevel: 0.99, reviewDays: 7 } }))).json()
    expect(hi.orderValue).toBeGreaterThan(lo.orderValue)
  })
  it('rejects bad json, wrong types and unusable csv with 400', async () => {
    expect((await analyze(post('{oops'))).status).toBe(400)
    expect((await analyze(post([1, 2]))).status).toBe(400)
    expect((await analyze(post({ sales: 5, stock: 'x' }))).status).toBe(400)
    expect((await analyze(post({ demo: true, settings: { serviceLevel: 2 } }))).status).toBe(400)
    const bad = await analyze(post({ sales: 'date,sku,qty\nnope', stock: 'sku,stock\nA,1' }))
    expect(bad.status).toBe(400)
    expect((await bad.json()).error).toBeTruthy()
  })
  it('order returns a text and csv purchase order for one supplier', async () => {
    const first = (await (await analyze(post({ demo: true }))).json()).orders[0]
    const id = demoDataset().suppliers.find((s) => s.name === first.supplier)!.id
    const r = await order(post({ demo: true, supplier: id }))
    expect(r.status).toBe(200)
    const j = await r.json()
    expect(j.text).toContain(first.supplier)
    expect(j.csv.split('\n').length).toBeGreaterThan(1)
  })
  it('order says so when a supplier needs nothing', async () => {
    expect((await order(post({ demo: true, supplier: 'nobody' }))).status).toBe(400)
  })
  it('forecast handler answers for the demo', async () => {
    const sku = demoDataset().skus[0]!.id
    const r = await forecast(post({ demo: true, sku, days: 7 }))
    expect(r.status).toBe(200)
    const j = await r.json()
    expect(j.next).toHaveLength(7)
    expect(j.daily).toBeGreaterThan(0)
  })
  it('forecast rejects an unknown sku and a silly horizon', async () => {
    expect((await forecast(post({ demo: true, sku: 'nope' }))).status).toBe(400)
    const sku = demoDataset().skus[0]!.id
    expect((await forecast(post({ demo: true, sku, days: 500 }))).status).toBe(400)
  })
})

describe('client fallback', () => {
  it('uses the server when it answers', async () => {
    const body = { shop: 'S', today: 1, counts: {}, ordersToday: 0, orderValue: 0, marginAtRisk: 0, urgent: [], orders: [], warnings: [] }
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })))
    expect((await fetchBrief({ demo: true }, DEFAULT_SETTINGS)).source).toBe('server')
  })
  it('falls back to the in-browser engine when the server is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })))
    const r = await fetchBrief({ demo: true }, DEFAULT_SETTINGS)
    expect(r.source).toBe('browser')
    expect(r.result.urgent.length).toBeGreaterThan(0)
  })
  it('falls back when the response is not json', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } })))
    expect((await fetchBrief({ demo: true }, DEFAULT_SETTINGS)).source).toBe('browser')
  })
  it('throws a readable error for unusable csv offline', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    await expect(fetchBrief({ sales: 'date,sku,qty\nx', stock: 'sku,stock\nA,1' }, DEFAULT_SETTINGS)).rejects.toThrow(/Sales line|sales/i)
  })
})
